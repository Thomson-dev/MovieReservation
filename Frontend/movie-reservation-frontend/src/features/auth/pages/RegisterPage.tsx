import registerPoster from '../../../assets/register-poster.webp'
import { AuthLayout } from '../../../components/layout/AuthLayout'
import { RegisterForm } from '../components/RegisterForm'

export function RegisterPage() {
  return (
    <AuthLayout title="Register" posterSrc={registerPoster}>
      <RegisterForm />
    </AuthLayout>
  )
}
