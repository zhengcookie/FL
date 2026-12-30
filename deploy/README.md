# deploy/ — 部署面

> ADR-0088：部署相关文件统一收在这里。部署 CLI 使用 **Python 3.9+ 标准库**，入口是 `deploy.py`，
> 目标服务器（Debian / PVE）自带 `python3`，不要求 Node。数据库与发布拓扑由 `topology.py` 统一解析。

## 目录

| 文件 | 作用 |
| --- | --- |
| `deploy.py` | 部署 CLI：拓扑输出、按变更重启、迁移、回滚、健康检查、测试环境 down |
| `topology.py` | 部署拓扑唯一 owner：解析 DB 模式、compose、迁移、备份与巡检策略，发布/校验拓扑快照 |
| `release_transaction.py` | 版本化发布计划与 `plan → execute → rollback → verify` 事务 |
| `docker-compose.prod.yml` / `docker-compose.external-db.yml` | 基础编排及外部 PostgreSQL 覆盖配置 |
| `env.defaults` | 部署默认值生成物（普通配置项唯一事实源 `backend/internal/deploy/topology.go`；`cd backend && go run ./cmd/gen-deploy`）；数据库拓扑策略以 `topology.py` 为准 |
| `setup-server.sh` | 服务器首次初始化（Docker / 部署用户 / 目录 / 防火墙 / cron） |
| `lxc-install-docker.sh` / `lxc-setup-ssh.sh` | LXC 容器内 Docker / SSH 初始化 |
| `backup-daily.sh` / `rbd-snap-hourly.sh` | 每日逻辑备份 / 每小时 RBD 快照 |
| `tests/` | 增量计划 / 回滚 / 迁移门的常驻判据物（Python `unittest` + Node `--test`） |

## 生产手动发布

合并 master 只更新代码。GitHub Actions 负责分支 CI。生产从 Windows 本机发起，需要 PowerShell 7.4+、Git、可免交互登录 pve-02 的 OpenSSH，以及 WSL 默认发行版的 Bash、Docker、gzip。镜像目标为 linux/amd64。

```powershell
pwsh scripts/publish.ps1          # 只显示本地 HEAD、目标和镜像标签，不联网
pwsh scripts/publish.ps1 -Apply   # 校验 HEAD 等于最新 origin/master 后发布
```

首次切换前，在 pve-02 的 /opt/forklift-training 下创建仅部署账户可读写的 production.env.sh（权限 600，UTF-8 无 BOM，LF 换行）。该文件由 Bash 加载，使用 KEY='value' 格式，值含单引号时按 Bash 规则转义。保存在服务器，严禁提交。原 .env 是 Compose 输出，不能直接 source。先备份它并对照现有配置和密钥管理记录迁移，GitHub production Secrets 此后不会自动注入。

- 必填 DOMAIN=gdyidao.cn、AUTH_COOKIE_DOMAIN=gdyidao.cn、SECRET_KEY、JWT_SECRET_KEY、CORS_ORIGINS、STORAGE_DRIVER。沿用现有密钥和允许来源，将管理端来源改成 https://admin.gdyidao.cn。脚本固定启用 Secure Cookie 和 full profile，资源域自动取 https://assets.gdyidao.cn。
- DB_MODE=external 时填 DATABASE_URL。DB_MODE=docker 时沿用原 DB_USER、DB_PASSWORD、PG_VOLUME、POSTGRES_IMAGE，核对数据卷挂载位置。对象存储使用 r2 时迁移 R2_ACCOUNT_ID、R2_ACCESS_KEY_ID、R2_SECRET_ACCESS_KEY、R2_BUCKET 和自定义 R2_ENDPOINT。
- 按原配置迁移初始账号密码、SMTP、腾讯短信、微信、诊断助手、TRUSTED_PROXIES、卷路径及 BACKUP_REMOTE_HOST / DIR / KEY 等覆盖项。不要写入镜像、发布标识或跳过备份、迁移的开关。网关切换见下方独立网关说明。

脚本只打包提交内容，忽略工作区修改。按 backend、frontend、workbench 三个源码目录的 Git tree 为镜像打标签，复用服务器已缓存的标签，缺失时用 WSL 构建，经 SSH 传输并核验镜像 ID。再次核对 master 后，在服务器持有 .publish.lock 时解包部署文件并调用 deploy/production.sh → deploy.py，复用备份、迁移、健康检查和回滚。发布期间不要并行操作 Compose。无需生产 GHCR 凭证。

## 常用命令

在部署根目录（生产为 `/opt/forklift-training`）执行：

```bash
python3 deploy/deploy.py                 # 仅在发布环境变量已加载时部署
python3 deploy/deploy.py --topology      # 只读输出当前配置解析出的拓扑 JSON（不碰 docker）
python3 deploy/deploy.py --check-topology-snapshot --json  # 校验已发布快照与当前发布标识，输出快照 JSON
python3 deploy/deploy.py --plan          # 只读计划：会动哪些容器、是否要迁移
python3 deploy/deploy.py --plan --json   # 机器可读计划（stdout 只有 JSON）
python3 deploy/deploy.py rollback        # 从版本化发布计划恢复上一版应用与拓扑
python3 deploy/deploy.py down            # 停栈，命名卷保留
python3 deploy/deploy.py local           # 本地 / 手动一键：构建前端与管理工作台 → 迁移 → 部署
```

常用开关：

- `--force`：重建全部**应用**服务（backend / frontend / open_school / workbench），不碰数据服务。
- `--force-data-services`：允许重建 postgres（危险，仅在确认卷/配置变更时有意义）。
- `--skip-migrate`：跳过迁移（本地模式直接用；远程仍可用 `SKIP_MIGRATION=true`）。
- `--remove-orphans`：`up` 时移除孤儿容器（默认不做，避免误删 profile 外服务）。

## 按变更重启怎么判定

每个服务先取三样事实：

1. 容器状态（不存在 / 停止 / 运行中）；
2. 运行容器的镜像（`Config.Image` + image ID）；
3. 运行容器的 `com.docker.compose.config-hash`，与 `docker compose config --hash=*` 现算值比较。

判定顺序（纯函数 `decide_service`，测试在 `tests/test_deploy.py`）：

| 情况 | 动作 |
| --- | --- |
| 容器不存在 | `create` |
| 容器停止 | `start` |
| 镜像 ID 不同（含同 tag 新镜像） | `recreate` |
| tag 不同但 image ID 相同（镜像源/代理前缀差异） | `skip` |
| compose config-hash 不同 | `recreate` |
| 以上都不是 | `skip` |
| **数据服务**配置漂移 | `blocked`（默认中止，需 `--force-data-services`） |

`postgres` 永远不因应用镜像变更进入计划；只有容器不存在/停止时才启动。

## 部署顺序

1. 预检查（docker / compose / curl / 磁盘 ≥ 2GB）；
2. 解析镜像加速代理 → 写 `.env`（内容未变则跳过写入）；
3. 记录当前运行镜像到 `backups/last-version.txt`；docker 模式并行做 `pg_dump` 备份，external 模式在迁移前同步备份；
4. 只拉取本地缺失的镜像（内容哈希标签命中即跳过）；
5. 确保 postgres 在运行，等待数据库就绪；
6. 迁移兼容性预检（镜像内迁移版本不得落后于数据库）；
7. 等待备份完成 → 清 dirty → **先迁移**；
8. 算应用计划，只对变化的服务 `up -d`（顺序 backend → frontend → open_school → workbench）。
   **不带 `--no-deps`**：compose 的 config-hash 包含 `depends_on`，带它创建出的容器标签哈希
   与 `compose config --hash` 永远不同，backend/frontend/open_school/workbench 会被判「配置变更」每次重建。
   数据服务仍由 `plan_data` 的 blocked 保护，`up <app>` 不会重建未变化的依赖；
10. 后端 / **管理工作台（直连回环 `127.0.0.1:18082/health`）** / 旧前端（`training.<DOMAIN>/health`，仍由 18081 承接）/ 公开网校真实 HTTP 健康检查通过后，原子发布 `backups/deployment-topology.json`，随后原子发布
    `backups/current-release-id`；两者属于同一发布标识，缺一、损坏或发布标识不一致都会使消费方失败关闭；
11. 清理悬空镜像、旧镜像、旧备份。

失败时：只有**已经动过应用容器**才自动回滚（回滚同样只重建 tag 变化的服务，并做运行镜像自证）；
镜像拉取 / 迁移预检阶段失败时线上版本没变，不回滚。

## .env 与默认值（2026-09-13 事故的反面教材）

- `.env` 由 `deploy.py` 生成在 **`$DEPLOY_PATH/.env`**，通过 `--env-file` 显式传给 compose。
- `deploy/env.defaults` 只被读进**内存默认值**（`getenv` 的最后一层兜底），**不会**写进 `os.environ`，
  更不会 `source`。发布环境传入的值（例如 `PG_VOLUME=/srv/ceph/pgdata`）永远优先。
- 镜像引用（`BACKEND_IMAGE` / `FRONTEND_IMAGE` / `WORKBENCH_IMAGE`）只由 `.env` 控制，
  避免 `env.defaults` 的本地镜像名盖掉部署脚本算好的 registry + tag。

## 配置拓扑与已发布快照

`deploy/topology.py` 是 `DB_MODE`、compose 组合、迁移、备份与巡检拓扑的唯一 owner。部署输入仍可包含
`DEPLOY_ENVIRONMENT`、`DB_MODE`、`POSTGRES_IMAGE`、`PG_VOLUME` 等环境变量，但消费方不再各自解释这些配置：

- testing 默认 `docker` / `postgres:19.0-trixie` / `pgdata-testing-19`；production 默认
  `docker` / `postgres:18-alpine` / `pgdata-prod`。环境变量可覆盖默认值。
- `external` 在基础 compose 上叠加 `deploy/docker-compose.external-db.yml`；不使用仓库内 PostgreSQL 容器。
- 迁移、发布前备份和巡检策略由拓扑一并解析。`--topology` 只读输出当前配置解析结果；
  `--plan --json` 还包含容器变更计划，两者都不是已发布快照。

部署成功（包括成功回滚）后发布 `backups/deployment-topology.json` 与 `backups/current-release-id`。
`backup-daily.sh` 和 infra-gateway 的 FL 巡检实例 只通过
`python3 deploy/deploy.py --check-topology-snapshot --json` 消费并校验这份快照，按其中的
`backup.strategy`、`watchdog.strategy` 与 `expected_containers` 执行；它们不读取 `DB_MODE`。
快照缺失、损坏或与当前发布标识不一致时 fail closed，拒绝备份和依赖快照的探测。修改拓扑配置后，以成功部署发布的快照为准。

## compose 项目名与数据卷

compose 文件从仓库根迁到 `deploy/` 后，默认项目名会从目录名变化，命名卷会跟着改名（＝空库）。
因此 `deploy/docker-compose.prod.yml` 顶部钉了：

```yaml
name: ${COMPOSE_PROJECT_NAME:-forklift-training}
```

命名卷仍是 `forklift-training_pgdata-prod` 等（`redisdata-prod` 随 #2109 退役）。生产实际用的是 environment secret `PG_VOLUME=/srv/ceph/pgdata18`（RBD 挂载），见下一节升级 runbook。
换宿主机想换项目名时，显式设置 `COMPOSE_PROJECT_NAME`（并在迁移数据卷前确认）。

## 生产迁库：PostgreSQL 18 → pve-01 LXC PostgreSQL 19.0

1. 登记固定地址和 DNS 后，在 pve-01 创建 Debian 13 非特权 LXC，配置 2 vCPU、2 GiB RAM、20 GiB `local-lvm` 根卷与 `vmbr0`。用 PGDG 安装 PostgreSQL 19.0。建库显式指定 `--encoding=UTF8`，核对源库的 locale 设置，配置 `pg_stat_statements`、SCRAM、TLS 和网络访问控制。pve-02 安装 PostgreSQL 19 客户端，将签发数据库服务证书的 CA 写入 `/etc/forklift/postgres-ca.crt`，确保应用容器用户可读。
2. 先用 PostgreSQL 19 客户端演练 `pg_dump -Fc` 和 `pg_restore --exit-on-error`。显式建角色，核对所有权、授权和库级设置。对比迁移状态、关键表行数、序列、文本排序和唯一约束。用生产镜像、隔离的应用环境和实际发行链路验证后端启动、读写、迁移与发布前备份。testing Docker 使用独立 `pgdata-testing-19` 卷。
3. 将基础备份与持续 WAL 归档存入独立 NFS `backup-nfs`。pve-01 故障时，先确认原库无法继续写入，在 pve-02 本地盘仅用 NFS 副本恢复，再将数据库服务入口切到恢复节点。切流前计时验证定点恢复、TLS 连通和应用探活。每日逻辑备份在 `/etc/forklift-backup.env` 配置 `PGSERVICEFILE`（服务文件权限为 0600，默认服务名 `forklift-backup`，包含连接参数和证书校验配置）；不再在该文件设置 `DB_MODE`，备份策略由成功部署发布的拓扑快照提供。核对 RGW 与远端副本。旧库的备份和快照先保留。
4. 维护窗口内暂停发布，暂停所有写入方。确认停写后重做最终导出和恢复。production 部署配置设 `DB_MODE=external`，production.env.sh 的 `DATABASE_URL` 指向新库，形式为 `postgresql://用户:编码后的密码@数据库域名/forklift_training?sslmode=verify-full&sslrootcert=/etc/forklift/postgres-ca.crt`。先用 `python3 deploy/deploy.py --topology` 与 `python3 deploy/deploy.py --plan` 核对 external overlay 和变更计划，再执行已验证的生产部署；成功后用 `python3 deploy/deploy.py --check-topology-snapshot --json` 确认快照为 external 策略，并在放开写入前通过只读探活。确认生产连接和备份均指向新库后停止旧 PostgreSQL 容器，保留原卷。
5. 开放写入前失败时，按版本化发布计划执行 `python3 deploy/deploy.py rollback`，恢复上一版应用与拓扑；若尚未形成可回滚发布而需显式改回 docker，则将 production 的 `DB_MODE` 改回 `docker`，确认 `PG_VOLUME` 指向原 RBD 挂载路径，先跑 `--plan` 核对再重新部署。开放写入后优先恢复 PostgreSQL 19。回切 18 前须先对账和转移新库写入。回滚只恢复发布计划中的上一版应用与拓扑；若上一版为 external，仍使用该外部库，终止发布时保留底层数据库。数据库恢复仍是独立 runbook，不由应用回滚自动执行。

## 大版本升级：PostgreSQL 15 → 18（一次性 runbook，#2109）

镜像版本不能靠一次 `docker compose up` 换过去：PG 18 的二进制打不开 PG 15 的数据目录。
全仓零 `CREATE EXTENSION`（没有扩展要在新集群里重装），所以走**逻辑备份搬运**最省事。
本流程必须人工按序执行，不要塞进 `deploy.py` —— 它一次性、不可重复。

**两条 2026-10-29 生产实测出来的事实，动手前先读：**

1. **生产的 `PG_VOLUME`（`/srv/ceph/pgdata`）不是普通目录，是 Ceph RBD 镜像的挂载点**
   （`/dev/rbd0` → xfs；`/etc/fstab` 按 UUID 挂载、`/etc/ceph/rbdmap` 负责 map，镜像上还有每小时快照）。
   挂载点**不能 `mv`**（实测 `Device or resource busy`）—— 升级必须**另起一个镜像**，
   旧镜像原样留着就是回滚件。
2. **18+ 官方镜像的挂载点是 `/var/lib/postgresql`，不是 `/var/lib/postgresql/data`。**
   18 起 PGDATA 变成 `/var/lib/postgresql/<主版本>/docker`；卷挂在旧路径上会被入口脚本判成
   「升级残留数据」并拒绝启动（实测 `there appears to be PostgreSQL data in: /var/lib/postgresql/data`）。

前置：`docker compose -f deploy/docker-compose.prod.yml config` 已是 `postgres:18-alpine`；宿主机能给
postgres 容器约 2G（不够时把 `shared_buffers` 降到 384MB、`effective_cache_size` 降到 1GB，改在 compose 的
`command:` 里）。

下面统一用这个变量。**必须带 `--env-file`**：`COMPOSE_PROJECT_NAME` 在 `.env` 里，漏了它会算出
另一个项目名，容器名与卷名全部对不上。

```bash
cd "$DEPLOY_PATH"
COMPOSE="docker compose --env-file .env -f deploy/docker-compose.prod.yml"
```

0. 记下当前迁移版本（后面要逐字对上）：

   ```bash
   $COMPOSE run --rm backend /app/bin/migrate status
   ```

1. 逻辑备份（用**旧**容器里的 15 版 `pg_dump`；落到 root 盘，别落进马上要被挪走的数据目录）：

   ```bash
   docker exec forklift-pg-prod pg_dump -U forklift -Fc -d forklift_training -f /tmp/fl15.dump
   docker cp forklift-pg-prod:/tmp/fl15.dump "$DEPLOY_PATH/backups/forklift15-$(date +%Y%m%d).dump"
   ```

2. 停应用（搬迁期间不接受写入）：

   ```bash
   $COMPOSE stop backend frontend
   ```

3. 准备新数据目录并切 `PG_VOLUME`（**纯增量，不碰旧镜像**）：

   ```bash
   rbd create forklift-data/pgdata18 --size 20G
   echo "forklift-data/pgdata18 id=admin,keyring=/etc/ceph/ceph.client.admin.keyring" >> /etc/ceph/rbdmap
   DEV=$(rbd device map forklift-data/pgdata18)
   mkfs.xfs -L pgdata18 "$DEV"
   mkdir -p /srv/ceph/pgdata18 && mount "$DEV" /srv/ceph/pgdata18
   chown 70:70 /srv/ceph/pgdata18 && chmod 700 /srv/ceph/pgdata18   # postgres 镜像内 uid=70
   UUID=$(blkid -s UUID -o value "$DEV")
   echo "UUID=$UUID /srv/ceph/pgdata18 xfs rw,defaults,noatime,x-systemd.requires=rbdmap.service 0 0" >> /etc/fstab

   sed -i 's|^PG_VOLUME=.*|PG_VOLUME=/srv/ceph/pgdata18|' production.env.sh
   sed -i 's|^PG_VOLUME=.*|PG_VOLUME=/srv/ceph/pgdata18|' .env   # 下次发布会写出同一个值
   ```

   命名卷的部署等价做法：换一个新卷名（旧卷保留）。判据相同 —— 18 必须在**空目录**上 initdb。

4. 停应用与旧库，再起新库（空目录由 18 initdb）：

   ```bash
   $COMPOSE stop backend frontend
   $COMPOSE stop postgres
   $COMPOSE up -d postgres
   $COMPOSE ps postgres      # 等 healthy
   ```

   ⚠️ 起来后的头几十秒，`pg_isready` 可能已经返回，但 `forklift_training` 还建在 initdb 的
   临时实例里 —— 这时连库会报 `database "forklift_training" does not exist`，**等 30 秒再判**。

5. 还原：

   ```bash
   docker cp "$DEPLOY_PATH/backups/forklift15-<日期>.dump" forklift-pg-prod:/tmp/fl15.dump
   docker exec forklift-pg-prod pg_restore -U forklift -d forklift_training \
     --no-owner --no-privileges /tmp/fl15.dump
   ```

6. 还原后自证：`migrate status` 的版本号必须与第 0 步**逐字相同**且 `CLEAN`；再抽查
   `hrwai_users` / `evaluations` / `points_ledger` 的行数与旧库一致。

7. 起服务：

   ```bash
   $COMPOSE up -d backend frontend
   ```

   **不要在这里手跑 `deploy.py`**：它会按当前 shell 的环境重写 `.env`，而 `SECRET_KEY` /
   `JWT_SECRET_KEY` / `DB_PASSWORD` 的权威来源是 production.env.sh —— 缺这些环境变量时会被写成空值，等于把生产锁死。
   `.env` 由 deploy.py 生成，本次不动它。

8. 冒烟：`curl -fsS https://<DOMAIN>/api/health` 返回 200；再走一遍登录与估值页。

**回滚**：旧镜像与旧挂载点一直没动过，切回去只要把 `PG_VOLUME` 指回去：

```bash
$COMPOSE stop postgres backend frontend
sed -i 's|^PG_VOLUME=.*|PG_VOLUME=/srv/ceph/pgdata|' production.env.sh
sed -i 's|^PG_VOLUME=.*|PG_VOLUME=/srv/ceph/pgdata|' .env
# 镜像与挂载目标改回 15 那一版（git revert，或临时改 compose 的 image 与 volumes）之后：
$COMPOSE up -d postgres
```

回滚**会丢掉**切到 18 之后写入的数据，因此只在零流量窗口执行。

**升级后必做**：`deploy/rbd-snap-hourly.sh` 的快照目标是 `forklift-data/pgdata`，升级后在线数据
在 `pgdata18` 上 —— 不同步改掉，每小时快照就还在拍旧镜像，在线数据失去小时级覆盖。

**观测**：升级后 `SELECT calls, mean_exec_time, query FROM pg_stat_statements ORDER BY calls DESC LIMIT 20;`
就是「哪些查询最重」的答案 —— 没有它，后续任何「该不该加回缓存」的判断都只能靠猜。

## 迁移失败门（ADR-0056 §6 / #1099）

- 默认：迁移失败 → `DeployError` → 进程退出 1，不重启应用。
- `ALLOW_MIGRATION_FAILURE=1`：显式带「新代码跑在旧 schema」的已知风险继续。
- `SKIP_MIGRATION=true`：整段迁移不跑（不存在失败与否）。
- dry-run 入口：`python3 deploy/deploy.py --migration-gate`（唯一判据点 `migration_failure_action`）。

## 管理工作台（workbench，18082）接入与网关切换

`workbench/` 已作为第四个应用服务接入 FL 部署面：compose 服务名 `workbench`、容器 `forklift-workbench-prod`、
镜像变量 `WORKBENCH_IMAGE`（tag 变量 `IMAGE_TAG_WORKBENCH`，缺省回退 `IMAGE_TAG`）、仅宿主机回环 `127.0.0.1:18082:8080`、
与旧 `frontend`（18081）并存。`deploy.py` 的应用计划/重建、镜像解析与代理/镜像源回退、`.env` 写入、拉取与旧镜像清理、
发布计划 previous/回滚、`desired_app_images`、拓扑快照 `expected_containers` 与健康检查均已包含它；部署健康检查在后端通过后
直接探测 `http://127.0.0.1:18082/health`（HTTP 200），再检查旧前端（18081，经 `training.<DOMAIN>/health`）和公开网校。
旧 `frontend` / `open_school` 行为保持不变；旧版已发布快照（尚未含 `forklift-workbench-prod`）仍可通过校验，
下一次成功部署发布的新快照会包含它。

配套事项：

1. **镜像构建与发布链路**：服务器上必须有 `forklift-workbench:<tag>` 镜像并由 `.env` 的 `WORKBENCH_IMAGE` 指向。
   `scripts/publish.ps1` 已按三个源码目录构建/传输镜像，`deploy/production.sh` 已接收并导出 `IMAGE_TAG_WORKBENCH`。
   部署前确认 `WORKBENCH_IMAGE`（或 `IMAGE_WORKBENCH`）未被生产 env 固定到旧标签；未设置时按 `IMAGE_TAG_WORKBENCH`
   解析为 `forklift-workbench:<tag>`（本地 `deploy.py local` 会在 `workbench/` 执行 `npm ci`/`npm run build`，compose 也保留了 `build: ../workbench`）。
2. **独立仓库 `infra-gateway` 的路由**：该仓库的 `sites/fl.caddy` 已将 `admin.<domain>`、`mentor.<domain>`、`recruit.<domain>` 三个
   工作区的 SPA 反代目标指向 `127.0.0.1:18082`（环境变量 `FL_WORKBENCH`，宿主端口变量 `WORKBENCH_HOST_PORT` 默认 18082）；
   `/api/` 继续反代 backend（workbench 的 nginx 对 `/api/` 返回 404，网关必须保持 API 独立路由）；`training.<domain>`、
   `ai.<domain>`、公开网校、移动端等其余入口继续指向原服务（18081 / 18090）。infra-gateway 的 `test_gateway.py` 与 watchdog 已分别
   覆盖新路由和 admin/training 双前端健康检查。
   上线时先发布 FL 的 `workbench` 镜像并确认 `curl -fsS http://127.0.0.1:18082/health` 返回 200（部署健康检查也会验证），
   再发布 infra-gateway 的 gateway，并验证 admin/mentor/recruit 三个域名的登录、SPA 深链刷新与 `/api` 请求。回退只需在
   infra-gateway 把这三个站点改回 `import spa_workspace` 并重建 gateway，工作台容器可保留运行。

## 生产巡检

独立仓库 `infra-gateway/watchdog/` 维护巡检程序和 systemd 模板。FL 发布仍负责生成拓扑快照。增减服务时更新 `topology.py` 并重新发布。容器和数据库探针拒绝使用无效快照，其他探针仍继续运行。

在 pve-02 用 `/usr/local/lib/infra-watchdog/run.sh fl --dry-run` 检查服务，用 `journalctl -u infra-watchdog@fl.service -n 30` 查自动执行结果。诊断助手地址改变时同步更新 `production.env.sh` 的 `DIAGNOSIS_ASSISTANT_URL` 与 `/etc/infra-watchdog.env` 的 `WATCH_ASSISTANT_HEALTH_URL`（含 `/api/health`）。磁盘与 WAL 归档由 infra 组监控。

## 判据物与本地校验

```bash
python3 -m unittest discover -s deploy/tests -p 'test_*.py' -v
node --test deploy/tests/deploy-migration-gate.test.mjs
node --test deploy/tests/deploy-rollback-plan.test.mjs
docker compose -f deploy/docker-compose.prod.yml config -q
```

CI 在 `.github/workflows/ci.yml` 的 `el-controls-selftest` job 里跑这些判据（Node 用例需要 `python3`），
并额外跑一次 `docker compose -f deploy/docker-compose.prod.yml config -q` 的语法校验。

## 域名、资源域与独立网关

公网入口由独立仓库 `infra-gateway` 管理。FL 仅发布回环端口 18081（旧前端）、18082（管理工作台 workbench）、8080（后端，测试环境用 18080）和 18090（网校）。先配置同机网关再运行依赖 HTTPS 的发布探针。更新 FL 的 DNS、CORS_ORIGINS、移动端请求和下载域名，资源地址设为 `R2_PUBLIC_DOMAIN=https://assets.gdyidao.cn`。官网继续使用 manage、api、cdn 三个子域。

LibreOffice sidecar 也归 `infra-gateway`：FL 后端只接入它创建的 `infra-sidecar` 外部网络，不再构建、发布或安装它的镜像与 AppArmor。先按网关仓库 README 启动共享 sidecar，再发布本应用接入它的版本。首次切换前保留旧的生产 Compose、sidecar 镜像和策略；跨这次移除服务的回滚需要恢复旧 Compose/镜像手工拉起旧 sidecar，`deploy.py rollback` 只覆盖当前 FL 仍声明的应用服务，不能单独把已删除的服务加回来。

| host | 职责 |
| --- | --- |
| `service.<domain>` | **移动端 API 入口**：`/api`、`/swagger`、`/health`。 |
| `training` / `mentor` / `admin` / `recruit`.`<domain>` | 四个工作区 SPA（同源 `/api` 反代） |
| `assets.<domain>` | 对象存储直出（公开 URL 基址 `R2_PUBLIC_DOMAIN`）+ `/reports/`；仅 GET/HEAD，未知前缀 404（不吐 SPA） |
| `dify.<domain>` | 内网 Dify 与知识库图片反代（SSE 不缓冲） |
| `ai.<domain>` | AI 大厅与三个智能体（同源 `/api`），估值入口为 `/agents/valuation` |
| `gdyidao.cn` | 一跳 301 到培训入口 |
| `www.gdyidao.cn` | 公开网校，由 Caddy 反代到宿主机回环 `127.0.0.1:18090` |

估值模型的结构化探测可在 AI 配置的操作菜单运行。部署变量 `AI_VALUATION_OUTPUT_FORMAT` 支持 `json_schema` 或 `json_object`。未设置时，DeepSeek 官方 Chat Completions 使用 `json_object`，其他配置沿用 `json_schema`。

更新附件前缀或文件类型后运行 `make gen-deploy`，将 `deploy/asset-policy.json` 交给网关仓库的 `import_assets.py`，验证并发布网关。应用部署不写网关配置。

公开网校进程不可达时，Caddy 将课程分享转到学员站的对应课程，目录转到课程中心，题库转到学员题库。需要主动撤回公开入口时，可将 `handle @publicSchool` 中的代理替换为 `import open_school_training_fallback`，校验后重新加载网关。该操作只切换公网入口，学员课程详情和数据库继续运行。

## 上线：存量 docx 正文块补转（票 #2981 / ADR-0114）

移动端自 #2974 起按「docx 正文块」渲染 Word 文章，而**上线前已经发布**的那批没有转换产物，
手机上只能拿下载卡。命令 `/app/bin/backfill-docx-blocks` 把它们批量补齐：

```bash
docker compose --env-file .env -f deploy/docker-compose.prod.yml run --rm backend /app/bin/backfill-docx-blocks            # dry-run：只清点
docker compose --env-file .env -f deploy/docker-compose.prod.yml run --rm backend /app/bin/backfill-docx-blocks -write     # 同步逐份补转
```

三条要点（**完整的上线步骤、核对查询与失败处置见
[`docs/design/2981-docx正文块存量补转-上线步骤.md`](../docs/design/2981-docx正文块存量补转-上线步骤.md)**）：

- **默认 dry-run**，`-write` 才落库；已就绪的不重转，同一份原文被多篇引用只转一次；
- **同步跑完才退出**（与网页上传的异步刻意相反）：中途被打断不会留下无法收敛的「转换中」，重跑即续；
- **退出码** `0` 干净 / `1` 有失败要人看 / `2` 只剩残留转换中（重跑一遍即可）。

读者端在补转期间**不会白屏**：公开详情只在 `ready` 时下发正文块，未就绪的自动退回
「说明 + 下载卡」——所以补转是纯增益，转不好也是上线前的老样子。


## 生产诊断：某个端点到底有没有真实流量

回答「这接口有人调吗 / 多少次 / 谁在调」时，**只有一个面可用**：后端容器 named volume 里的 `app.log`。

```bash
# 在 pve-02（生产应用宿主）上，按路径计数
F=/var/lib/docker/volumes/forklift-training_logs-data/_data/app.log
grep -a "\"path\": \"/api/valuation/auth/logout\"" "$F" | wc -l
```

三条口径，少一条就会得出错结论：

1. **必须带 `-a`**。该文件含二进制字节，不加 `-a` 时 `grep` 只回一句 `binary file matches` 而**不给计数** —— 看着像 0，其实什么都没数。
2. 前端容器只提供静态页面。统计 API 流量请读取后端日志，独立网关日志仅用于核查路由和连接问题。
3. **计数不带方向，要回到行里看**。日志行由 `logger/access.go` 逐请求写一条 JSON：`{method, path, status, duration_ms, ip, user_id, user_role, request_id}`。判「是不是集成客户端在调」看 `user_id` / `user_role` 与同一 `ip` 前后的请求时序，而不是只看总数（2026-09-30 那次就是靠这个把「33 天 1 次」定性成人为试探而非使用）。

留存边界：`app.log` 由 lumberjack 按 `LOG_DIR=/data/logs`、`LOG_MAX_SIZE_MB`（生产 100）、`LOG_MAX_BACKUPS`（7）、`LOG_MAX_AGE_DAYS`（30）、`LOG_COMPRESS` 轮转（实现 `backend/internal/logger/logger.go` 的 `newRotatingFile`），跨容器重建留存；实测窗口 33 天 / 13.5 万行。⚠️ 归档只在**越过大小阈值时**才产生，所以「卷里只有一个 app.log」不等于「没配轮转」。

### 迁移 000104 与门户历史数据

此版本删除 FL 中的官网产品、案例、素材及内容精选共 14 张旧表，并移除旧翻译功能绑定。门户数据库独立维护，不随 FL 回滚。升级仍存有旧数据的环境前，先与门户逐条核对、归档差异并验证备份可恢复。学员阅读、搜索和收藏使用门户公开接口，可通过 production.env.sh 的 `PORTAL_API_URL` 覆盖默认地址。

000104 的 down 仅重建旧表结构。需要恢复数据时，回到 103 后使用升级前备份，先恢复产品、案例、媒体主表，再恢复关联表、其余数据及序列，最后核对行数、内容和旧翻译绑定。生产归档在 pve-02 的 `/opt/fl-portal-archive-20261229/`，其中 restore.list 用于指定数据恢复顺序，differences.json 含差异记录和原绑定。
