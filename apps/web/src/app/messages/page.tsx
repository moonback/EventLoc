'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { ErrorText } from '@/components/ui';
import { api, useAction, useApi } from '@/lib/api';
import { RequireAuth, type Me } from '@/lib/auth';

interface Thread {
  user: { id: string; name: string };
  last: string;
  at: string;
}
interface Conversation {
  user: { id: string; name: string };
  messages: { id: string; senderId: string; body: string; createdAt: string }[];
}

function Messages({ me }: { me: Me }) {
  const other = useSearchParams().get('u');
  const threads = useApi<Thread[]>('/messages/threads');
  const convo = useApi<Conversation>(other ? `/messages/${other}` : null);
  const [text, setText] = useState('');
  const bottom = useRef<HTMLDivElement>(null);
  const action = useAction(() => {
    setText('');
    convo.reload();
    threads.reload();
  });

  // shortcut: rafraîchissement toutes les 5 s ; passer à Supabase Realtime / WebSocket pour du temps réel.
  useEffect(() => {
    const t = setInterval(() => {
      convo.reload();
      threads.reload();
    }, 5000);
    return () => clearInterval(t);
  }, [convo.reload, threads.reload]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'nearest' }); // ne pas renvoyer : Chrome renvoie désormais une Promise
  }, [convo.data?.messages.length]);

  return (
    <div className="mx-auto grid max-w-5xl gap-4 px-4 py-8 md:grid-cols-[260px_1fr]">
      <aside className="card h-fit p-2">
        <h1 className="px-3 py-2 text-lg font-semibold">Messages</h1>
        {threads.data?.length === 0 && !other && <p className="px-3 pb-3 text-sm text-slate-500">Aucune conversation. Contactez un loueur depuis une annonce.</p>}
        <ul>
          {threads.data?.map((t) => (
            <li key={t.user.id}>
              <Link href={`/messages?u=${t.user.id}`} className={`block rounded-lg px-3 py-2 ${t.user.id === other ? 'bg-brand-50' : 'hover:bg-slate-50'}`}>
                <p className="font-medium">{t.user.name}</p>
                <p className="truncate text-sm text-slate-500">{t.last}</p>
              </Link>
            </li>
          ))}
        </ul>
      </aside>
      <section className="card flex min-h-[60vh] flex-col p-0">
        {!other ? (
          <p className="m-auto text-slate-500">Sélectionnez une conversation.</p>
        ) : (
          <>
            <h2 className="border-b border-slate-200 px-5 py-3 font-semibold">{convo.data?.user.name ?? '…'}</h2>
            <div className="flex-1 space-y-2 overflow-y-auto p-5" aria-live="polite">
              {convo.data?.messages.length === 0 && <p className="text-sm text-slate-500">Écrivez le premier message.</p>}
              {convo.data?.messages.map((m) => (
                <div key={m.id} className={`max-w-[75%] rounded-2xl px-4 py-2 text-sm ${m.senderId === me.id ? 'ml-auto bg-brand-600 text-white' : 'bg-slate-100'}`}>
                  <p className="whitespace-pre-line">{m.body}</p>
                  <p className={`mt-1 text-[10px] ${m.senderId === me.id ? 'text-brand-100' : 'text-slate-400'}`}>
                    {new Date(m.createdAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}
                  </p>
                </div>
              ))}
              <div ref={bottom} />
            </div>
            <form
              className="flex gap-2 border-t border-slate-200 p-3"
              onSubmit={(e) => {
                e.preventDefault();
                action.run(() => api('/messages', { body: { to: other, body: text } }));
              }}
            >
              <label className="sr-only" htmlFor="msg">Votre message</label>
              <input id="msg" className="input" placeholder="Votre message…" value={text} onChange={(e) => setText(e.target.value)} required />
              <button className="btn-primary" disabled={action.busy}>Envoyer</button>
            </form>
            <div className="px-3 pb-2"><ErrorText error={action.error ?? convo.error} /></div>
          </>
        )}
      </section>
    </div>
  );
}

export default function Page() {
  return (
    <RequireAuth>
      {(me) => (
        <Suspense>
          <Messages me={me} />
        </Suspense>
      )}
    </RequireAuth>
  );
}
