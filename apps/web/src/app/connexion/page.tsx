'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ErrorText } from '@/components/ui';
import { api, useAction } from '@/lib/api';
import { homeFor, useAuth, type Me } from '@/lib/auth';

export default function Login() {
  const router = useRouter();
  const { setToken } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const action = useAction();

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <form
        className="card space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          action.run(async () => {
            const { token, user } = await api<{ token: string; user: Me }>('/auth/login', { body: form });
            setToken(token);
            router.push(homeFor(user.role));
          });
        }}
      >
        <h1 className="text-2xl font-bold">Connexion</h1>
        <div>
          <label className="label" htmlFor="email">E-mail</label>
          <input id="email" type="email" autoComplete="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
        </div>
        <div>
          <label className="label" htmlFor="pwd">Mot de passe</label>
          <input id="pwd" type="password" autoComplete="current-password" className="input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
        </div>
        <button className="btn-primary w-full" disabled={action.busy}>Se connecter</button>
        <ErrorText error={action.error} />
        <p className="text-center text-sm text-slate-600">
          Pas encore de compte ? <Link href="/inscription" className="text-brand-700 hover:underline">Inscrivez-vous</Link>
        </p>
      </form>
    </div>
  );
}
