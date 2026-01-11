import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { useLoginMutation } from '../store/api';
import { useAppDispatch } from '../store/hooks';
import { setAuth } from '../store/authSlice';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';

const Schema = z.object({
  username: z.string().min(1, 'اكتب اسم المستخدم'),
  password: z.string().min(1, 'اكتب كلمة المرور')
});
type Form = z.infer<typeof Schema>;

export default function LoginPage() {
  const nav = useNavigate();
  const dispatch = useAppDispatch();
  const [login, { isLoading }] = useLoginMutation();
  const { register, handleSubmit, formState: { errors } } = useForm<Form>({ resolver: zodResolver(Schema) });

  const onSubmit = async (data: Form) => {
    try {
      const res = await login(data).unwrap();
      dispatch(setAuth({ token: res.token, user: res.user }));
      toast.success('تم تسجيل الدخول');
      nav('/');
    } catch (e: any) {
      toast.error(e?.data?.message || 'فشل تسجيل الدخول');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-sm p-6">
        <div className="text-xl font-bold text-slate-900 mb-1">تسجيل الدخول</div>
        <div className="text-sm text-slate-500 mb-6">ادخل بياناتك للدخول للنظام</div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
          <Input label="اسم المستخدم" {...register('username')} />
          {errors.username && <div className="text-xs text-red-600">{errors.username.message}</div>}
          <Input label="كلمة المرور" type="password" {...register('password')} />
          {errors.password && <div className="text-xs text-red-600">{errors.password.message}</div>}

          <Button disabled={isLoading} className="w-full">
            {isLoading ? '...' : 'دخول'}
          </Button>
        </form>

        <div className="mt-6 text-xs text-slate-500">
          Local API: <span className="font-mono">{import.meta.env.VITE_API_BASE_URL}</span>
        </div>
      </div>
    </div>
  );
}
