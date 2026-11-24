import loginPoster from '../../../assets/login-poster.webp'
import { AuthLayout } from '../../../components/layout/AuthLayout'
import { LoginForm } from '../components/LoginForm'

export function LoginPage() {
  return (
    <AuthLayout
      posterSrc={loginPoster}
      // The pilot stands right of centre, so keep more of the right side when cropping.
      posterPosition="object-[70%_center]"
      title={
        <>
          Hey there,
          <br />
          welcome back
        </>
      }
    >
      <LoginForm />
    </AuthLayout>
  )
}
