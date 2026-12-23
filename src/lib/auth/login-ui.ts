// Words of the sign-in screen. The Kazakh version waits for a native speaker (23.12): /kz keeps the Russian one.
const RU = {
  title: 'Войти',
  email: 'Электронная почта',
  password: 'Пароль',
  submit: 'Войти',
  busy: 'Вход...',
  or: 'или',
  google: 'Продолжить с Google',
  failed: 'Не удалось войти. Проверьте почту и пароль.',
};
type LoginUi = typeof RU;
const EN: LoginUi = {
  title: 'Sign in',
  email: 'Email',
  password: 'Password',
  submit: 'Sign in',
  busy: 'Signing in...',
  or: 'or',
  google: 'Continue with Google',
  failed: 'Could not sign in. Check your email and password.',
};
const ZH: LoginUi = {
  title: '登录',
  email: '电子邮箱',
  password: '密码',
  submit: '登录',
  busy: '正在登录…',
  or: '或',
  google: '使用 Google 登录',
  failed: '登录失败，请检查邮箱和密码。',
};

export function loginUi(locale: string): LoginUi {
  return locale === 'zh' ? ZH : locale === 'en' ? EN : RU;
}
