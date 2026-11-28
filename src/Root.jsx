import { useCallback, useEffect, useRef, useState } from 'react';
import { Wallet } from 'lucide-react';
import { supabase, configured } from './supabaseClient';
import App from './App';

const LEGACY = { Food: 'Grocery', Housing: 'Other' };

export default function Root() {
  const [session, setSession] = useState(undefined);
  useEffect(() => {
    if (!configured) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (!configured) return <Shell title="Backend not connected"><p>Add <b>VITE_SUPABASE_URL</b> and <b>VITE_SUPABASE_ANON_KEY</b> (see README), then rebuild.</p></Shell>;
  if (session === undefined) return <Shell title="Loading…" />;
  if (!session) return <AuthScreen />;
  return <FamilyGate session={session} />;
}

function Shell({ title, children }) {
  return <div className="auth-wrap"><div className="panel auth-card">
    <div className="brand-icon"><Wallet size={22} /></div><h2>FamilyFin</h2><h3>{title}</h3>{children}
  </div></div>;
}

function AuthScreen() {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const submit = async e => {
    e.preventDefault(); setBusy(true); setMsg('');
    const { email, password, name } = form;
    const { data, error } = mode === 'login'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { data: { full_name: name.trim() } } });
    setBusy(false);
    if (error) setMsg(error.message);
    else if (mode === 'signup' && !data.session) setMsg('Account created. Check your email to confirm, then log in.');
  };

  return <Shell title={mode === 'login' ? 'Log in' : 'Create your account'}>
    <form onSubmit={submit} className="auth-form">
      {mode === 'signup' && <label>Your name<input required value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Ram" /></label>}
      <label>Email<input required type="email" value={form.email} onChange={e => set('email', e.target.value)} /></label>
      <label>Password<input required type="password" minLength={6} value={form.password} onChange={e => set('password', e.target.value)} /></label>
      {msg && <div className="notice">{msg}</div>}
      <button className="primary-btn" disabled={busy}>{mode === 'login' ? 'Log in' : 'Sign up'}</button>
      <button type="button" className="text-btn" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setMsg(''); }}>
        {mode === 'login' ? 'New here? Create an account' : 'Have an account? Log in'}
      </button>
    </form>
  </Shell>;
}

function FamilySetup({ onDone, onSignOut }) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const run = async (fn, args) => {
    setMsg('');
    const { error } = await supabase.rpc(fn, args);
    if (error) setMsg(error.message); else onDone();
  };
  return <Shell title="Set up your family">
    <div className="auth-form">
      <label>Start a new family<input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. The Madhav Family" /></label>
      <button className="primary-btn" disabled={!name.trim()} onClick={() => run('create_family', { family_name: name })}>Create family</button>
      <label>…or join with an invite code<input value={code} onChange={e => setCode(e.target.value)} placeholder="Ask a family member for the code" /></label>
      <button className="secondary-btn" disabled={!code.trim()} onClick={() => run('join_family', { code })}>Join family</button>
      {msg && <div className="notice">{msg}</div>}
      <button className="text-btn" onClick={onSignOut}>Sign out</button>
    </div>
  </Shell>;
}

function FamilyGate({ session }) {
  const uid = session.user.id;
  const [profile, setProfile] = useState(undefined);
  const [family, setFamily] = useState(null);
  const [members, setMembers] = useState([]);
  const [rows, setRows] = useState([]);
  const saveTimer = useRef(null);
  const signOut = () => supabase.auth.signOut();

  const loadProfile = useCallback(async () => {
    const { data } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle();
    setProfile(data ?? null);
  }, [uid]);
  useEffect(() => { loadProfile(); }, [loadProfile]);

  const familyId = profile?.family_id;
  const loadFamily = useCallback(async () => {
    if (!familyId) return;
    const [f, m, t] = await Promise.all([
      supabase.from('families').select('*').eq('id', familyId).single(),
      supabase.from('profiles').select('id, full_name').eq('family_id', familyId),
      supabase.from('transactions').select('*').eq('family_id', familyId)
        .order('date', { ascending: false }).order('created_at', { ascending: false }),
    ]);
    if (f.data) setFamily(f.data);
    if (m.data) setMembers(m.data);
    if (t.data) setRows(t.data);
  }, [familyId]);

  useEffect(() => {
    if (!familyId) return;
    loadFamily();
    const ch = supabase.channel('family-' + familyId);
    ['transactions', 'profiles', 'families'].forEach(table =>
      ch.on('postgres_changes', {
        event: '*', schema: 'public', table,
        filter: table === 'families' ? `id=eq.${familyId}` : table === 'profiles' ? `family_id=eq.${familyId}` : `family_id=eq.${familyId}`,
      }, loadFamily));
    ch.subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [familyId, loadFamily]);

  if (profile === undefined) return <Shell title="Loading…" />;
  if (!familyId) return <FamilySetup onDone={loadProfile} onSignOut={signOut} />;
  if (!family) return <Shell title="Loading your family…" />;

  const names = Object.fromEntries(members.map(m => [m.id, m.full_name || 'Member']));
  const transactions = rows.map(r => ({ ...r, category: LEGACY[r.category] || r.category, amount: Number(r.amount), member: names[r.user_id] || 'Member' }));

  const addTransaction = async d => {
    await supabase.from('transactions').insert({
      family_id: familyId, user_id: uid, title: d.title.trim(), category: d.category,
      amount: d.amount, type: d.type, method: d.method, date: d.date,
    });
    loadFamily();
  };
  const removeTransaction = async id => {
    setRows(prev => prev.filter(r => r.id !== id));
    await supabase.from('transactions').delete().eq('id', id);
  };
  const setBudget = value => {
    setFamily(f => ({ ...f, budget: value }));
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => supabase.from('families').update({ budget: value }).eq('id', familyId), 600);
  };

  return <App session={session} family={family} members={members} transactions={transactions}
    addTransaction={addTransaction} removeTransaction={removeTransaction}
    budget={Number(family.budget)} setBudget={setBudget} onSignOut={signOut} />;
}
