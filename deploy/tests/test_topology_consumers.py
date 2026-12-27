"""部署拓扑 workflow 与 shell 消费面的公开 seam 测试。"""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
DEPLOY_DIR = ROOT / "deploy"
sys.path.insert(0, str(DEPLOY_DIR))

from effective_config import EffectiveConfig
from topology import resolve_topology, snapshot_path_for, write_topology_snapshot
BACKUP_PATH = DEPLOY_DIR / "backup-daily.sh"


class ComposeSidecarOwnershipTest(unittest.TestCase):
    def test_fl_compose_does_not_own_the_libreoffice_service(self):
        compose = (DEPLOY_DIR / "docker-compose.prod.yml").read_text(encoding="utf-8")
        self.assertNotIn("\n  libreoffice:\n", compose)
        self.assertNotIn("apparmor=docker-libreoffice", compose)
        self.assertIn("infra-sidecar", compose)


class ShellTopologyConsumerTest(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.tmp = Path(self.temporary.name)
        self.bash = shutil.which("bash") or "bash"
        self.remote_deploy = self.tmp / "deploy"
        self.remote_deploy.mkdir()
        for module in DEPLOY_DIR.glob("*.py"):
            shutil.copy2(module, self.remote_deploy / module.name)
        self.bin_dir = self.tmp / "bin"
        self.bin_dir.mkdir()
        self.command_log = self.tmp / "commands.log"
        self.command_log.write_text("", encoding="utf-8")
        self._stub("docker", """#!/usr/bin/env bash
printf 'docker %s\\n' "$*" >> "$COMMAND_LOG"
if [ "$1" = ps ]; then
  while IFS= read -r name; do
    [ -n "$name" ] && printf '%s|Up 2 seconds (healthy)\\n' "$name"
  done <<< "${DOCKER_RUNNING_NAMES:-}"
elif [ "$1" = exec ]; then
  printf 'fake-dump'
fi
""")
        self._stub("pg_dump", """#!/usr/bin/env bash
printf 'pg_dump %s\\n' "$*" >> "$COMMAND_LOG"
printf 'fake-dump'
""")
        self._stub("aws", """#!/usr/bin/env bash
printf 'aws %s\\n' "$*" >> "$COMMAND_LOG"
""")
        self._stub("ssh", """#!/usr/bin/env bash
printf 'ssh %s\\n' "$*" >> "$COMMAND_LOG"
exit 1
""")
        self.backup_env = self.tmp / "backup.env"
        self.backup_env.write_text(
            "AWS_ACCESS_KEY_ID=test\n"
            "AWS_SECRET_ACCESS_KEY=test\n"
            "RGW_ENDPOINT=http://rgw.example.test\n"
            "PGSERVICEFILE=/tmp/forklift-backup-service.conf\n"
            "REMOTE_HOST=\n",
            encoding="utf-8",
        )
        self.environment = {
            **os.environ,
            "PATH": str(self.bin_dir) + os.pathsep + os.environ["PATH"],
            "LC_ALL": "C.UTF-8",
            "DEPLOY_PATH": self._bash_path(self.tmp),
            "COMMAND_LOG": self._bash_path(self.command_log),
            "BACKUP_ENV_FILE": self._bash_path(self.backup_env),
            "BKDIR": self._bash_path(self.tmp / "local-backups"),
            "PG_DUMP_BIN": self._bash_path(self.bin_dir / "pg_dump"),
        }
        for name in ("IMAGE_TAG", "GITHUB_SHA", "RELEASE_ID", "DB_MODE"):
            self.environment.pop(name, None)

    def _stub(self, name: str, body: str):
        path = self.bin_dir / name
        path.write_text(body, encoding="utf-8", newline="\n")
        path.chmod(0o755)

    def _bash_path(self, path: Path) -> str:
        value = path.as_posix()
        if os.name == "nt":
            return "/" + path.drive[0].lower() + value[2:]
        return value

    def _publish(self, mode: str):
        topology = resolve_topology(
            config=EffectiveConfig(declarations={"DB_MODE": "docker", "PG_VOLUME": "pgdata-prod"}),
            environment={"IMAGE_TAG": "sha-current", "DB_MODE": mode},
            deploy_path=self.tmp,
        )
        write_topology_snapshot(snapshot_path_for(self.tmp), topology)
        self.backup_env.write_text(
            self.backup_env.read_text(encoding="utf-8")
            + f"DB_MODE={'external' if mode == 'docker' else 'docker'}\n",
            encoding="utf-8",
        )
        self.environment["DOCKER_RUNNING_NAMES"] = "\n".join(topology.database.expected_containers)
        return topology

    def _run(self, script: Path, *arguments: str):
        completed = subprocess.run(
            [self.bash, "-s", "--", *arguments],
            input=script.read_bytes(),
            cwd=ROOT,
            env=self.environment,
            capture_output=True,
            timeout=30,
        )
        return subprocess.CompletedProcess(
            completed.args,
            completed.returncode,
            completed.stdout.decode("utf-8", errors="replace"),
            completed.stderr.decode("utf-8", errors="replace"),
        )

    def _snapshot(self):
        return subprocess.run(
            [sys.executable, str(self.remote_deploy / "deploy.py"), "--check-topology-snapshot", "--json"],
            env={**self.environment, "DEPLOY_PATH": str(self.tmp)}, capture_output=True, text=True, timeout=30,
        )

    def _backup(self):
        return self._run(BACKUP_PATH)

    def test_backup_consumes_snapshot(self):
        source = BACKUP_PATH.read_text(encoding="utf-8")
        self.assertNotRegex(source, r"\bDB_MODE\b")
        self.assertIn("--check-topology-snapshot", source)
        self.assertIn("python3", source)
        self.assertNotIn("jq ", source)

    def test_watchdog_snapshot_contract(self):
        for mode, strategy in (("docker", "docker_postgres"), ("external", "external_postgres_tls")):
            with self.subTest(mode=mode):
                topology = self._publish(mode)
                result = self._snapshot()
                self.assertEqual(result.returncode, 0, result.stderr)
                data = json.loads(result.stdout)
                self.assertEqual(data["watchdog"]["strategy"], strategy)
                self.assertEqual(data["expected_containers"], list(topology.database.expected_containers))

    def test_daily_backup_dispatches_dump_strategy_from_snapshot(self):
        for mode in ("docker", "external"):
            with self.subTest(mode=mode):
                self.command_log.write_text("", encoding="utf-8")
                self._publish(mode)
                result = self._backup()
                self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
                commands = self.command_log.read_text(encoding="utf-8")
                if mode == "docker":
                    self.assertIn("docker exec forklift-pg-prod pg_dump", commands)
                    self.assertNotIn("pg_dump -w", commands)
                else:
                    self.assertIn("pg_dump -w", commands)
                    self.assertNotIn("docker exec", commands)
                self.assertIn("aws --endpoint-url", commands)
                self.assertTrue(list((self.tmp / "local-backups").glob("db_*.sql.gz")))

    def test_missing_corrupt_stale_and_mismatched_snapshots_stop_both_consumers(self):
        for script_name in ("snapshot", "backup"):
            for failure in ("missing", "corrupt", "stale_marker", "missing_marker", "mismatch"):
                with self.subTest(script=script_name, failure=failure):
                    self.command_log.write_text("", encoding="utf-8")
                    self._publish("docker")
                    snapshot = snapshot_path_for(self.tmp)
                    marker = snapshot.parent / "current-release-id"
                    if failure == "missing":
                        snapshot.unlink()
                        marker.unlink()
                    elif failure == "corrupt":
                        snapshot.write_text("{not-json", encoding="utf-8")
                    elif failure == "stale_marker":
                        marker.write_text("sha-stale\n", encoding="utf-8")
                    elif failure == "missing_marker":
                        marker.unlink()
                    else:
                        self.environment["IMAGE_TAG"] = "sha-next"
                    result = self._snapshot() if script_name == "snapshot" else self._backup()
                    self.assertNotEqual(result.returncode, 0, result.stdout + result.stderr)
                    commands = self.command_log.read_text(encoding="utf-8")
                    self.assertNotIn("docker ", commands)
                    self.assertNotIn("pg_dump ", commands)
                    self.assertNotIn("aws ", commands)
                    self.environment.pop("IMAGE_TAG", None)


if __name__ == "__main__":
    unittest.main()
