const path = require('path');
const { loadUts } = require('./utsHarness');

const LOGIN = path.join(__dirname, '..', 'pages', 'login', 'composables', 'useLoginForm.uts');
const flush = async () => { await Promise.resolve(); await Promise.resolve(); };

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

function createForm() {
  const getCaptchaApi = jest.fn().mockResolvedValue({ id: 'captcha-1', image: 'image-1' });
  const sendCodeApi = jest.fn().mockResolvedValue({});
  const loginByCode = jest.fn().mockRejectedValue(new Error('验证码错误'));
  const bindings = {
    ref: (value) => ({ value }),
    computed: (fn) => ({ get value() { return fn(); } }),
    useAuthStore: () => ({ loginByCode }),
    getCaptchaApi,
    sendCodeApi,
    saveSecureCredentials: jest.fn(),
    saveAccountOnly: jest.fn(),
    clearSecureCredentials: jest.fn(),
    afterLoginSuccess: jest.fn(),
    showAgreementNotice: jest.fn(),
    uni: { showToast: jest.fn(), showLoading: jest.fn(), hideLoading: jest.fn() },
    setInterval,
    clearInterval,
  };
  const { useLoginForm } = loadUts(LOGIN, bindings);
  return { form: useLoginForm({ isSupported: { value: false } }), getCaptchaApi, sendCodeApi, uni: bindings.uni };
}

async function focusAndFill(form) {
  form.onCodeFocus();
  await flush();
  form.captchaValue.value = 'abcd';
}

describe('登录验证码图形验证行为', () => {
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.clearAllTimers(); jest.useRealTimers(); jest.restoreAllMocks(); });

  test.each([
    ['phone', '13800138000', 'setPhone'],
    ['email', 'user@example.com', 'setEmail'],
  ])('%s 按钮入口先展开图形验证，再发送', async (channel, target, setter) => {
    const { form, getCaptchaApi, sendCodeApi } = createForm();
    form.switchMode(channel);
    form[setter](target);
    await form.onSendCode(channel);
    await flush();
    expect(form.captchaOpen.value).toBe(true);
    expect(getCaptchaApi).toHaveBeenCalledTimes(1);
    expect(sendCodeApi).not.toHaveBeenCalled();
    form.captchaValue.value = 'abcd';
    await form.onSendCode(channel);
    expect(sendCodeApi).toHaveBeenCalledWith(target, channel, 'login', 'captcha-1', 'abcd');
  });

  test.each([['phone', '请输入 11 位手机号'], ['email', '请输入邮箱']])(
    '%s 地址为空时不能发送验证码', async (channel, message) => {
      const { form, sendCodeApi, uni } = createForm();
      form.switchMode(channel);
      await focusAndFill(form);
      await form.onSendCode(channel);
      expect(sendCodeApi).not.toHaveBeenCalled();
      expect(uni.showToast).toHaveBeenLastCalledWith(expect.objectContaining({ title: message }));
      expect(form.countdown.value).toBe(0);
    }
  );

  test('图形码加载失败后点击刷新可恢复并发送', async () => {
    const { form, getCaptchaApi, sendCodeApi } = createForm();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    getCaptchaApi.mockRejectedValueOnce(new Error('网络错误'))
      .mockResolvedValueOnce({ id: 'retry', image: 'retry-image' });
    form.setPhone('13800138000');
    form.onCodeFocus();
    await flush();
    expect(form.captchaFailed.value).toBe(true);
    form.refreshCaptcha();
    await flush();
    expect(form.captchaFailed.value).toBe(false);
    expect(form.captchaImage.value).toBe('retry-image');
    form.captchaValue.value = 'retry-answer';
    await form.onSendCode('phone');
    expect(sendCodeApi).toHaveBeenCalledWith('13800138000', 'phone', 'login', 'retry', 'retry-answer');
  });

  test('重复聚焦保留已输入图形码，不重复加载', async () => {
    const { form, getCaptchaApi } = createForm();
    form.setPhone('13800138000');
    await focusAndFill(form);
    form.onCodeFocus();
    await flush();
    expect(form.captchaValue.value).toBe('abcd');
    expect(getCaptchaApi).toHaveBeenCalledTimes(1);
  });

  test.each([
    ['phone', '13800138000', '13900139000', 'setPhone', 'phoneCode'],
    ['email', 'user@example.com', 'other@example.com', 'setEmail', 'emailCode'],
  ])('%s 地址变化清空短信或邮箱验证码，同值输入不清空', (channel, initial, changed, setter, code) => {
    const { form } = createForm();
    form.switchMode(channel);
    form[setter](initial);
    form[code].value = '123456';
    form[setter](initial);
    expect(form[code].value).toBe('123456');
    form[setter](changed);
    expect(form[code].value).toBe('');
  });

  test('倒计时结束后可通过按钮获取新图形码并重发', async () => {
    const { form, getCaptchaApi, sendCodeApi } = createForm();
    getCaptchaApi.mockResolvedValueOnce({ id: 'first', image: 'first-image' })
      .mockResolvedValueOnce({ id: 'second', image: 'second-image' });
    form.setPhone('13800138000');
    await focusAndFill(form);
    await form.onSendCode('phone');
    jest.advanceTimersByTime(60000);
    expect(form.countdown.value).toBe(0);
    await form.onSendCode('phone');
    await flush();
    expect(form.captchaOpen.value).toBe(true);
    expect(sendCodeApi).toHaveBeenCalledTimes(1);
    form.captchaValue.value = 'efgh';
    await form.onSendCode('phone');
    expect(sendCodeApi).toHaveBeenLastCalledWith('13800138000', 'phone', 'login', 'second', 'efgh');
    expect(form.countdown.value).toBe(60);
  });

  test.each([
    ['phone', '13800138000', 'setPhone'],
    ['email', 'user@example.com', 'setEmail'],
  ])('%s 聚焦展开图形验证，成功发送后收起并倒计时', async (channel, target, setter) => {
    const { form, getCaptchaApi, sendCodeApi } = createForm();
    form.switchMode(channel);
    form[setter](target);
    expect(form.captchaOpen.value).toBe(false);
    await focusAndFill(form);
    expect(form.captchaOpen.value).toBe(true);
    expect(getCaptchaApi).toHaveBeenCalledTimes(1);
    await form.onSendCode(channel);
    expect(sendCodeApi).toHaveBeenCalledWith(target, channel, 'login', 'captcha-1', 'abcd');
    expect(form.captchaOpen.value).toBe(false);
    expect(form.countdown.value).toBe(60);
    jest.advanceTimersByTime(1000);
    expect(form.countdown.value).toBe(59);
  });

  test.each([
    ['phone', '13800138000', '13900139000', 'setPhone'],
    ['email', 'user@example.com', 'other@example.com', 'setEmail'],
  ])('%s 成功地址改动再改回：保留倒计时，清码且不再展开', async (channel, initial, changed, setter) => {
    const { form } = createForm();
    form.switchMode(channel);
    form[setter](initial);
    await focusAndFill(form);
    await form.onSendCode(channel);
    form[setter](changed);
    expect(form.countdown.value).toBe(60);
    await focusAndFill(form);
    expect(form.captchaOpen.value).toBe(true);
    form[setter](initial);
    expect(form.captchaValue.value).toBe('');
    form.onCodeFocus();
    expect(form.captchaOpen.value).toBe(false);
    jest.advanceTimersByTime(60000);
    form.onCodeFocus();
    expect(form.captchaOpen.value).toBe(false);
  });

  test.each([
    ['phone', '13800138000', '13900139000', 'setPhone', 'phoneCode'],
    ['email', 'user@example.com', 'other@example.com', 'setEmail', 'emailCode'],
  ])('%s 两个地址成功发送后改回先前地址不展开且不恢复验证码', async (channel, first, second, setter, code) => {
    const { form, sendCodeApi } = createForm();
    form.switchMode(channel);
    form[setter](first);
    await focusAndFill(form);
    await form.onSendCode(channel);
    form[code].value = '123456';
    jest.advanceTimersByTime(60000);
    form[setter](second);
    expect(form[code].value).toBe('');
    await focusAndFill(form);
    await form.onSendCode(channel);
    expect(sendCodeApi).toHaveBeenCalledTimes(2);
    form[code].value = '654321';
    form[setter](first);
    expect(form[code].value).toBe('');
    form.onCodeFocus();
    expect(form.captchaOpen.value).toBe(false);
    expect(form[code].value).toBe('');
  });

  test('发送新地址期间改回原地址，成功后仍启动倒计时', async () => {
    const { form, sendCodeApi } = createForm();
    form.setPhone('13800138000');
    await focusAndFill(form);
    await form.onSendCode('phone');
    jest.advanceTimersByTime(60000);
    form.setPhone('13900139000');
    await focusAndFill(form);
    const pending = deferred();
    sendCodeApi.mockReturnValueOnce(pending.promise);
    const sending = form.onSendCode('phone');
    form.setPhone('13800138000');
    pending.resolve({});
    await sending;
    expect(form.countdown.value).toBe(60);
  });

  test.each([
    ['phone', '13800138000', 'setPhone'],
    ['email', 'user@example.com', 'setEmail'],
  ])('%s 发送失败刷新图形码并允许再次发送', async (channel, target, setter) => {
    const { form, getCaptchaApi, sendCodeApi } = createForm();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    getCaptchaApi.mockResolvedValueOnce({ id: 'first', image: 'first-image' })
      .mockResolvedValueOnce({ id: 'second', image: 'second-image' });
    sendCodeApi.mockRejectedValueOnce(new Error('发送失败')).mockResolvedValueOnce({});
    form.switchMode(channel);
    form[setter](target);
    await focusAndFill(form);
    await form.onSendCode(channel);
    await flush();
    expect(form.countdown.value).toBe(0);
    expect(form.captchaImage.value).toBe('second-image');
    form.captchaValue.value = 'efgh';
    await form.onSendCode(channel);
    expect(sendCodeApi).toHaveBeenLastCalledWith(target, channel, 'login', 'second', 'efgh');
    expect(form.countdown.value).toBe(60);
  });

  test.each(['mode', 'role'])('图形码请求在途时切换 %s，旧响应不能重新显示', async (change) => {
    const { form, getCaptchaApi } = createForm();
    const pending = deferred();
    getCaptchaApi.mockReturnValueOnce(pending.promise);
    form.setPhone('13800138000');
    form.onCodeFocus();
    if (change === 'mode') form.switchMode('email');
    if (change === 'role') form.switchRole('recruiter');
    pending.resolve({ id: 'old', image: 'old-image' });
    await flush();
    expect(form.captchaOpen.value).toBe(false);
    expect(form.captchaImage.value).not.toBe('old-image');
  });

  test.each(['mode', 'role'])('图形码已展开后切换 %s 会收起并清空输入', async (change) => {
    const { form } = createForm();
    form.setPhone('13800138000');
    await focusAndFill(form);
    if (change === 'mode') form.switchMode('email');
    else form.switchRole('recruiter');
    expect(form.captchaOpen.value).toBe(false);
    expect(form.captchaValue.value).toBe('');
  });

  test('发送在途时切换通道，旧成功响应不能在新通道启动倒计时', async () => {
    const { form, sendCodeApi } = createForm();
    const pending = deferred();
    sendCodeApi.mockReturnValueOnce(pending.promise);
    form.setPhone('13800138000');
    await focusAndFill(form);
    const sending = form.onSendCode('phone');
    form.switchMode('email');
    pending.resolve({});
    await sending;
    expect(form.mode.value).toBe('email');
    expect(form.countdown.value).toBe(0);
    expect(form.captchaOpen.value).toBe(false);
  });

  test.each(['mode', 'role'])('发送在途切换 %s 后旧成功不影响新上下文', async (change) => {
    const { form, sendCodeApi, uni } = createForm();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const pending = deferred();
    sendCodeApi.mockReturnValueOnce(pending.promise);
    form.setPhone('13800138000');
    await focusAndFill(form);
    const sending = form.onSendCode('phone');
    if (change === 'mode') {
      form.switchMode('email');
      form.setEmail('user@example.com');
      form.emailCode.value = '123456';
    } else {
      form.switchRole('recruiter');
      form.switchRole('learner');
      form.phoneCode.value = '123456';
    }
    form.agreed.value = true;
    await form.onSubmit();
    expect(form.codeHint.value).toContain('还可再试 4 次');
    uni.showToast.mockClear();
    pending.resolve({});
    await sending;
    expect(form.codeHint.value).toContain('还可再试 4 次');
    expect(uni.showToast).not.toHaveBeenCalled();
    expect(uni.hideLoading).toHaveBeenCalledTimes(2);
    expect(form.sendingCode.value).toBe(false);
    if (change === 'mode') form.switchMode('phone');
    form.onCodeFocus();
    expect(form.captchaOpen.value).toBe(false);
  });

  test.each(['mode', 'role'])('发送在途切换 %s 后旧失败不显示结果', async (change) => {
    const { form, sendCodeApi, getCaptchaApi, uni } = createForm();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const pending = deferred();
    sendCodeApi.mockReturnValueOnce(pending.promise);
    form.setPhone('13800138000');
    await focusAndFill(form);
    const sending = form.onSendCode('phone');
    if (change === 'mode') form.switchMode('email');
    else form.switchRole('recruiter');
    uni.showToast.mockClear();
    pending.reject(new Error('旧请求失败'));
    await sending;
    expect(uni.showToast).not.toHaveBeenCalled();
    expect(uni.hideLoading).toHaveBeenCalledTimes(1);
    expect(form.sendingCode.value).toBe(false);
    expect(getCaptchaApi).toHaveBeenCalledTimes(1);
  });

  test('发送在途改变地址：成功按实际发送目标记录并启动倒计时', async () => {
    const { form, sendCodeApi } = createForm();
    const pending = deferred();
    sendCodeApi.mockReturnValueOnce(pending.promise);
    form.setPhone('13800138000');
    await focusAndFill(form);
    const sending = form.onSendCode('phone');
    form.setPhone('13900139000');
    pending.resolve({});
    await sending;
    expect(form.countdown.value).toBe(60);
    form.onCodeFocus();
    expect(form.captchaOpen.value).toBe(true);
    form.setPhone('13800138000');
    form.onCodeFocus();
    expect(form.captchaOpen.value).toBe(false);
  });

  test('发送在途改地址后成功：刷新已消费的图形码以供新地址重发', async () => {
    const { form, getCaptchaApi, sendCodeApi } = createForm();
    const pending = deferred();
    getCaptchaApi.mockResolvedValueOnce({ id: 'first', image: 'first-image' })
      .mockResolvedValueOnce({ id: 'second', image: 'second-image' });
    sendCodeApi.mockReturnValueOnce(pending.promise).mockResolvedValueOnce({});
    form.setPhone('13800138000');
    await focusAndFill(form);
    const sending = form.onSendCode('phone');
    form.setPhone('13900139000');
    pending.resolve({});
    await sending;
    await flush();
    expect(form.captchaOpen.value).toBe(true);
    expect(form.captchaImage.value).toBe('second-image');
    expect(form.captchaValue.value).toBe('');
    jest.advanceTimersByTime(60000);
    form.captchaValue.value = 'efgh';
    await form.onSendCode('phone');
    expect(sendCodeApi).toHaveBeenLastCalledWith('13900139000', 'phone', 'login', 'second', 'efgh');
  });
});
