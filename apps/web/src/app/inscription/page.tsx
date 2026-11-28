'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { ErrorText } from '@/components/ui';
import { api, useAction } from '@/lib/api';
import { homeFor, useAuth, type Me } from '@/lib/auth';

function Register() {
  const router = useRouter();
  const params = useSearchParams();
  const { setToken } = useAuth();
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: params.get('role') === 'RENTER' ? 'RENTER' : 'CLIENT',
  });
  const action = useAction();

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <form
        className="card space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          action.run(async () => {
            const { token, user } = await api<{ token: string; user: Me }>('/auth/register', { body: form });
            setToken(token);
            router.push(homeFor(user.role));
          });
        }}
      >
        <h1 className="text-2xl font-bold">Créer un compte</h1>
        <fieldset>
          <legend className="label">Je souhaite</legend>
          <div className="grid grid-cols-2 gap-2">
            {[
              ['CLIENT', '🎉 Louer du matériel'],
              ['RENTER', '🏪 Proposer mon matériel'],
            ].map(([value, label]) => (
              <label key={value} className={`cursor-pointer rounded-lg border p-3 text-center text-sm ${form.role === value ? 'border-brand-600 bg-brand-50 font-medium' : 'border-slate-300'}`}>
                <input type="radio" name="role" value={value} className="sr-only" checked={form.role === value} onChange={() => setForm({ ...form, role: value })} />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label className="label" htmlFor="name">{form.role === 'RENTER' ? 'Nom ou raison sociale' : 'Nom complet'}</label>
          <input id="name" className="input" autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={2} />
        </div>
        <div>
          <label className="label" htmlFor="email">E-mail</label>
          <input id="email" type="email" autoComplete="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
        </div>
        <div>
          <label className="label" htmlFor="pwd">Mot de passe (8 caractères minimum)</label>
          <input id="pwd" type="password" autoComplete="new-password" className="input" minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
        </div>
        <button className="btn-primary w-full" disabled={action.busy}>Créer mon compte</button>
        <ErrorText error={action.error} />
        <p className="text-center text-sm text-slate-600">
          Déjà inscrit ? <Link href="/connexion" className="text-brand-700 hover:underline">Connexion</Link>
        </p>
      </form>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Register />
    </Suspense>
  );
}
