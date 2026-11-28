import { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard, ReceiptText, Wallet, Users, ChartNoAxesCombined, Settings,
  Bell, Plus, ShoppingBasket, Zap, Car, Home, Utensils, X, Menu, Search,
  ArrowUpRight, ArrowDownRight, CalendarDays, PiggyBank, Trash2, LogOut, Pill, GraduationCap, ShoppingBag, Sparkles, Pencil, Download, Upload, ChevronLeft, ChevronRight
} from 'lucide-react';
import {
  ResponsiveContainer, PieChart, Pie, Cell, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid
} from 'recharts';

function today() { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
const money = n => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);
const nav = [
  ['Dashboard', LayoutDashboard], ['Expenses', ReceiptText], ['Budget', Wallet],
  ['Family', Users], ['Reports', ChartNoAxesCombined], ['Settings', Settings]
];
const EXPENSE_CATEGORIES = ['Grocery','Medicine','Transport','Dining','Bills','Education','Shopping','Personal Care','Other'];
const categoryIcons = { Grocery: ShoppingBasket, Medicine: Pill, Transport: Car, Dining: Utensils, Bills: Zap, Education: GraduationCap, Shopping: ShoppingBag, 'Personal Care': Sparkles, Other: ReceiptText };

export default function App({ session, family, members, transactions, addTransaction: saveTransaction, updateTransaction, removeTransaction, budget, setBudget, onSignOut, onSetName, onChangePassword, onLeaveFamily, onRemoveMember, onImport }) {
  const [active, setActive] = useState('Dashboard');
  const [showForm, setShowForm] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const me = members.find(m => m.id === session.user.id) || {};
  const initials = (me.full_name || '?').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();


  const income = transactions.filter(t => t.type === 'income').reduce((s,t) => s+t.amount, 0);
  const expenses = transactions.filter(t => t.type === 'expense').reduce((s,t) => s+t.amount, 0);
  const balance = income - expenses;
  const monthKey = today().slice(0, 7);
  const monthTx = useMemo(() => transactions.filter(t => (t.date || '').slice(0, 7) === monthKey), [transactions, monthKey]);
  const monthIncome = monthTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const monthExpenses = monthTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const isOwner = family.owner_id === session.user.id;
  const filtered = transactions.filter(t => (t.title + t.category + t.member).toLowerCase().includes(search.toLowerCase()));
  const addTransaction = async data => { setShowForm(false); await saveTransaction(data); };

  return <div className="app-shell">
    <aside className={`sidebar ${mobileMenu ? 'open' : ''}`}>
      <div className="brand"><div className="brand-icon"><Wallet size={22}/></div><div><b>FamilyFin</b><small>Family finances, together</small></div><button className="icon-btn close-menu" onClick={() => setMobileMenu(false)}><X/></button></div>
      <div className="nav-label">WORKSPACE</div>
      <nav>{nav.map(([name, Icon]) => <button key={name} className={`nav-link ${active===name?'selected':''}`} onClick={() => {setActive(name);setMobileMenu(false);}}><Icon size={19}/><span>{name}</span></button>)}</nav>
      <div className="sidebar-bottom"><div className="family-mini"><div className="avatar-stack"><span>F</span><span>M</span><span>Y</span></div><div><b>{family.name}</b><small>{members.length} member{members.length===1?'':'s'}</small></div></div><button className="nav-link" onClick={onSignOut}><LogOut size={18}/>Sign out</button></div>
    </aside>
    {mobileMenu && <div className="scrim" onClick={() => setMobileMenu(false)} />}
    <main className="main-area">
      <header className="topbar">
        <button className="icon-btn mobile-menu-btn" onClick={() => setMobileMenu(true)}><Menu/></button>
        <div><div className="eyebrow">FAMILY WORKSPACE</div><h1>{active}</h1></div>
        <div className="top-actions"><span className="date-chip"><CalendarDays size={15}/>{new Date().toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</span><Notifications transactions={transactions} expenses={monthExpenses} budget={budget} meId={session.user.id}/><div className="profile"><span className="profile-avatar">{initials}</span><div><b>{me.full_name||'Me'}</b><small>{family.name}</small></div></div></div>
      </header>
      {active === 'Dashboard' && <Dashboard income={monthIncome} expenses={monthExpenses} balance={balance} budget={budget} transactions={transactions} monthTx={monthTx} onAdd={() => setShowForm(true)} onNavigate={setActive} />}
      {active === 'Expenses' && <Expenses transactions={filtered} search={search} setSearch={setSearch} onAdd={() => setShowForm(true)} onDelete={removeTransaction} onEdit={setEditing}/>}
      {active === 'Budget' && <Budget expenses={monthExpenses} budget={budget} setBudget={setBudget}/>}
      {active === 'Family' && <Family transactions={transactions} members={members} family={family}/>}
      {active === 'Reports' && <Reports transactions={transactions}/>}
      {active === 'Settings' && <SettingsPage session={session} family={family} members={members} transactions={transactions} me={me} isOwner={isOwner}
        onSetName={onSetName} onChangePassword={onChangePassword} onLeaveFamily={onLeaveFamily} onRemoveMember={onRemoveMember} onImport={onImport}/>}
    </main>
    <nav className="bottom-nav">{nav.map(([name,Icon]) => <button key={name} className={active===name?'active':''} onClick={()=>setActive(name)}><Icon size={19}/><span>{name}</span></button>)}</nav>
    {showForm && <TransactionModal onClose={() => setShowForm(false)} onSave={addTransaction}/>}
    {editing && <TransactionModal initial={editing} onClose={() => setEditing(null)} onSave={async d => { const id = editing.id; setEditing(null); await updateTransaction(id, d); }}/>}
  </div>;
}

function Notifications({ transactions, expenses, budget, meId }) {
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(() => { try { return localStorage.getItem('familyfin-seen') || ''; } catch { return ''; } });
  const items = useMemo(() => {
    const list = [];
    const pct = budget ? expenses / budget * 100 : 0;
    const day = new Date().toISOString().slice(0, 10);
    if (pct >= 100) list.push({ id: 'budget', alert: true, at: day, text: `Monthly budget exceeded: ${money(expenses)} spent of ${money(budget)}.` });
    else if (pct >= 80) list.push({ id: 'budget', alert: true, at: day, text: `${Math.round(pct)}% of the monthly budget is used (${money(expenses)} of ${money(budget)}).` });
    [...transactions].filter(t => t.user_id !== meId).sort((a, b) => (b.created_at || '').localeCompare(a.created_at || '')).slice(0, 6)
      .forEach(t => list.push({ id: t.id, at: t.created_at || '', text: `${t.member} added ${t.type === 'income' ? 'income' : 'an expense'}: ${t.title} (${money(t.amount)}).` }));
    return list;
  }, [transactions, expenses, budget, meId]);
  const unread = items.some(i => i.at > seen);
  const toggle = () => {
    if (!open) { const now = new Date().toISOString(); setSeen(now); try { localStorage.setItem('familyfin-seen', now); } catch {} }
    setOpen(!open);
  };
  return <div className="notif-wrap">
    <button className="icon-btn notification" onClick={toggle} aria-label="Notifications"><Bell size={19}/>{unread && !open && <i/>}</button>
    {open && <><div className="notif-scrim" onClick={() => setOpen(false)}/><div className="notif-panel">
      <div className="notif-title">Notifications</div>
      {items.length ? items.map(i => <div key={i.id} className={`notif-item${i.alert ? ' alert' : ''}`}>{i.text}</div>) : <div className="notif-empty">You're all caught up.</div>}
    </div></>}
  </div>;
}

function Dashboard({income,expenses,balance,budget,transactions,monthTx,onAdd,onNavigate}) {
  const spendPct = budget ? Math.min(100, expenses/budget*100) : 0;
  const categories = useMemo(() => {
    const sums = {};
    monthTx.filter(t=>t.type==='expense').forEach(t=>sums[t.category]=(sums[t.category]||0)+t.amount);
    return Object.entries(sums).map(([name,value])=>({name,value}));
  },[monthTx]);
  const colors = ['#159a83','#f0ad4e','#6d82d9','#df7b72','#9b79c8','#4fb3d9','#d98bb5','#8bb85a','#9aa5ab'];
  return <div className="content">
    <div className="welcome-row"><div><h2>Good morning, Family! <span>☀️</span></h2><p>Here’s what’s happening with your money.</p></div><button className="primary-btn" onClick={onAdd}><Plus size={18}/> Add transaction</button></div>
    <section className="summary-grid">
      <SummaryCard label="Total family balance" amount={money(balance)} note="Income minus expenses" icon={Wallet} tone="navy"/>
      <SummaryCard label="Monthly income" amount={money(income)} note="Money received" icon={ArrowDownRight} tone="green"/>
      <SummaryCard label="Monthly expenses" amount={money(expenses)} note="Money spent" icon={ArrowUpRight} tone="orange"/>
    </section>
    <section className="dashboard-grid">
      <div className="panel budget-panel">
        <div className="panel-heading"><div><h3>Monthly budget</h3><p>Keep your family spending on track</p></div><button className="text-btn" onClick={()=>onNavigate('Budget')}>Manage budget</button></div>
        <div className="budget-numbers"><div><strong>{money(expenses)}</strong><small>Spent so far</small></div><div className="right"><strong>{money(budget)}</strong><small>Monthly limit</small></div></div>
        <div className="progress-track"><div style={{width:`${spendPct}%`}}/></div>
        <div className="progress-foot"><span>{Math.round(spendPct)}% of budget used</span><span>{money(Math.max(0,budget-expenses))} remaining</span></div>
        {spendPct>=80 && <div className="budget-alert">You have used more than 80% of your monthly budget.</div>}
      </div>
      <div className="panel chart-panel">
        <div className="panel-heading"><div><h3>Spending by category</h3><p>Where your money goes</p></div></div>
        {categories.length ? <div className="pie-wrap"><ResponsiveContainer width="55%" height={175}><PieChart><Pie data={categories} dataKey="value" nameKey="name" innerRadius={48} outerRadius={72} paddingAngle={3}>{categories.map((c,i)=><Cell key={c.name} fill={colors[i%colors.length]}/>)}</Pie><Tooltip formatter={v=>money(v)}/></PieChart></ResponsiveContainer><div className="legend">{categories.slice(0,5).map((c,i)=><div key={c.name}><i style={{background:colors[i%colors.length]}}/><span>{c.name}</span><b>{money(c.value)}</b></div>)}</div></div> : <p className="empty">Add expenses to see your category breakdown.</p>}
      </div>
    </section>
    <section className="panel transactions-panel">
      <div className="panel-heading"><div><h3>Recent transactions</h3><p>Your family's latest activity</p></div><button className="text-btn" onClick={()=>onNavigate('Expenses')}>View all</button></div>
      <TransactionRows transactions={transactions.slice(0,5)}/>
    </section>
  </div>;
}
function SummaryCard({label,amount,note,icon:Icon,tone}) {
  return <div className="summary-card"><div className="summary-top"><span>{label}</span><div className={`summary-icon ${tone}`}><Icon size={19}/></div></div><strong>{amount}</strong><small>{note}</small></div>;
}
function TransactionRows({transactions,onDelete,onEdit}) {
  if(!transactions.length) return <div className="empty">No transactions yet. Add your first transaction.</div>;
  return <div className="transaction-list">{transactions.map(t=>{const Icon=categoryIcons[t.category]||ReceiptText;return <div className="transaction-row" key={t.id}><div className="transaction-icon"><Icon size={18}/></div><div className="transaction-info"><b>{t.title}</b><small>{t.category} · {t.member} · {t.date}</small></div><strong className={t.type==='income'?'positive':''}>{t.type==='income'?'+':'−'}{money(t.amount)}</strong>{onEdit&&<button className="delete-btn" title="Edit transaction" onClick={()=>onEdit(t)}><Pencil size={16}/></button>}{onDelete&&<button className="delete-btn" title="Delete transaction" onClick={()=>onDelete(t.id)}><Trash2 size={16}/></button>}</div>})}</div>;
}
function Expenses({transactions,search,setSearch,onAdd,onDelete,onEdit}) {
  return <div className="content"><div className="page-intro"><div><h2>All transactions</h2><p>Keep track of every rupee your family earns and spends.</p></div><button className="primary-btn" onClick={onAdd}><Plus size={18}/> Add transaction</button></div><div className="panel"><div className="search-box"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search transactions, categories or members..."/></div><TransactionRows transactions={transactions} onDelete={onDelete} onEdit={onEdit}/></div></div>;
}
function Budget({expenses,budget,setBudget}) {
  return <div className="content"><div className="page-intro"><div><h2>Monthly budget</h2><p>Set a spending limit and monitor your progress.</p></div></div><div className="panel budget-editor"><div className="budget-big"><span>Current spending</span><strong>{money(expenses)}</strong></div><label htmlFor="budget">Monthly family budget (₹)</label><input id="budget" type="number" min="0" value={budget} onChange={e=>setBudget(Math.max(0,Number(e.target.value)))}/><div className="progress-track"><div style={{width:`${budget?Math.min(100,expenses/budget*100):0}%`}}/></div><p>{money(Math.max(0,budget-expenses))} remaining out of {money(budget)}</p></div></div>;
}
function Family({transactions,members,family}) {
  const [copied,setCopied]=useState(false);
  const copy=()=>{navigator.clipboard?.writeText(family.invite_code);setCopied(true);setTimeout(()=>setCopied(false),1500);};
  return <div className="content"><div className="page-intro"><div><h2>Family members</h2><p>See how expenses are shared across your household.</p></div></div><div className="member-grid">{members.map((m,i)=>{const total=transactions.filter(t=>t.user_id===m.id&&t.type==='expense').reduce((s,t)=>s+t.amount,0);return <div className="panel member-card" key={m.id}><div className={`member-avatar avatar-${i%3}`}>{(m.full_name||'?')[0].toUpperCase()}</div><h3>{m.full_name||'Member'}</h3><p>Family member</p><strong>{money(total)}</strong><small>Expenses recorded</small></div>})}</div><div className="notice"><Users size={18}/> Invite code: <b>{family.invite_code}</b> <button className="text-btn" onClick={copy}>{copied?'Copied':'Copy'}</button> Relatives sign up, then enter this code to join.</div></div>;
}
function Reports({transactions}) {
  const [month,setMonth]=useState(today().slice(0,7));
  const all = month==='all';
  const shift = d => { const [y,m]=month.split('-').map(Number); const dt=new Date(y,m-1+d,1); setMonth(`${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}`); };
  const rows = all ? transactions : transactions.filter(t=>(t.date||'').slice(0,7)===month);
  const income = rows.filter(t=>t.type==='income').reduce((s,t)=>s+t.amount,0);
  const spent = rows.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amount,0);
  const data = EXPENSE_CATEGORIES.map(name=>({name,amount:rows.filter(t=>t.type==='expense'&&t.category===name).reduce((s,t)=>s+t.amount,0)}));
  const label = all ? 'All time' : new Date(Number(month.slice(0,4)),Number(month.slice(5,7))-1,1).toLocaleDateString('en-IN',{month:'long',year:'numeric'});
  return <div className="content"><div className="page-intro"><div><h2>Expense reports</h2><p>See where your family's money went, month by month.</p></div></div>
    <div className="month-bar">
      <button className="icon-btn" disabled={all} onClick={()=>shift(-1)} aria-label="Previous month"><ChevronLeft size={18}/></button>
      <input type="month" value={all?'':month} onChange={e=>e.target.value&&setMonth(e.target.value)}/>
      <button className="icon-btn" disabled={all} onClick={()=>shift(1)} aria-label="Next month"><ChevronRight size={18}/></button>
      <button className="secondary-btn" onClick={()=>setMonth(all?today().slice(0,7):'all')}>{all?'Pick a month':'All time'}</button>
    </div>
    <section className="summary-grid">
      <SummaryCard label="Income" amount={money(income)} note={label} icon={ArrowDownRight} tone="green"/>
      <SummaryCard label="Expenses" amount={money(spent)} note={label} icon={ArrowUpRight} tone="orange"/>
      <SummaryCard label="Saved" amount={money(income-spent)} note="Income minus expenses" icon={PiggyBank} tone="navy"/>
    </section>
    <div className="panel report-panel"><h3>Expenses by category · {label}</h3>
      {spent ? <><div className="bar-chart"><ResponsiveContainer width="100%" height={280}><BarChart data={data} margin={{top:15,right:12,left:5,bottom:5}}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="name" tickLine={false} interval={0} angle={-35} textAnchor="end" height={64} tick={{fontSize:11}}/><YAxis tickLine={false} axisLine={false}/><Tooltip formatter={v=>money(v)}/><Bar dataKey="amount" fill="#159a83" radius={[6,6,0,0]}/></BarChart></ResponsiveContainer></div>
      <div className="cat-list">{data.filter(d=>d.amount>0).sort((a,b)=>b.amount-a.amount).map(d=><div key={d.name}><span>{d.name}</span><b>{money(d.amount)}</b><small>{Math.round(d.amount/spent*100)}%</small></div>)}</div></> : <p className="empty">No expenses recorded for this period.</p>}
    </div></div>;
}
function SettingsPage({session,family,members,transactions,me,isOwner,onSetName,onChangePassword,onLeaveFamily,onRemoveMember,onImport}) {
  const [name,setName]=useState(me.full_name||'');
  const [pw,setPw]=useState('');
  const [msg,setMsg]=useState({});
  const [busy,setBusy]=useState('');
  const [copied,setCopied]=useState(false);
  const flash=(k,t)=>setMsg(p=>({...p,[k]:t}));
  const run=async(k,fn,ok)=>{setBusy(k);flash(k,'');try{const r=await fn();flash(k,typeof ok==='function'?ok(r):ok);}catch(e){flash(k,e.message||'Something went wrong');}setBusy('');};
  const download=(file,text,type)=>{const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=url;a.download=file;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  const slim=transactions.map(t=>({title:t.title,category:t.category,amount:t.amount,type:t.type,method:t.method,date:t.date,member:t.member}));
  const exportJson=()=>download(`familyfin-backup-${today()}.json`,JSON.stringify({app:'familyfin',version:1,exportedAt:new Date().toISOString(),family:{name:family.name,budget:Number(family.budget)},transactions:slim},null,2),'application/json');
  const esc=v=>`"${String(v??'').replace(/"/g,'""')}"`;
  const exportCsv=()=>download(`familyfin-${today()}.csv`,'\ufeff'+['Date,Type,Category,Title,Amount,Method,Member',...slim.map(t=>[t.date,t.type,t.category,t.title,t.amount,t.method,t.member].map(esc).join(','))].join('\r\n'),'text/csv');
  const parseBackup=text=>{
    const d=JSON.parse(text);const list=Array.isArray(d)?d:d.transactions;
    if(!Array.isArray(list))throw new Error('This file is not a FamilyFin backup.');
    const ok=list.filter(r=>r&&typeof r.title==='string'&&r.title.trim()&&Number(r.amount)>0&&['income','expense'].includes(r.type)&&/^\d{4}-\d{2}-\d{2}$/.test(r.date||''));
    if(!ok.length)throw new Error('No valid transactions found in this file.');
    return ok.map(r=>({title:r.title.trim().slice(0,120),category:String(r.category||'Other'),amount:Number(r.amount),type:r.type,method:r.method?String(r.method):'UPI',date:r.date}));
  };
  const restore=e=>{const f=e.target.files[0];e.target.value='';if(!f)return;run('backup',async()=>onImport(parseBackup(await f.text())),r=>`Restored ${r.added} transaction${r.added===1?'':'s'}${r.skipped?` (${r.skipped} already existed)`:''}.`);};
  const copy=()=>{navigator.clipboard?.writeText(family.invite_code);setCopied(true);setTimeout(()=>setCopied(false),1500);};
  const Note=({k})=>msg[k]?<div className="notice">{msg[k]}</div>:null;
  return <div className="content"><div className="page-intro"><div><h2>Settings</h2><p>Your profile, family and data.</p></div></div>
    <div className="settings-grid">
      <div className="panel settings-card"><h3>Profile</h3>
        <label>Email<input value={session.user.email||''} disabled/></label>
        <label>Your name<input value={name} maxLength={60} onChange={e=>setName(e.target.value)}/></label>
        <button className="primary-btn" disabled={busy==='name'||!name.trim()} onClick={()=>run('name',()=>onSetName(name),'Name updated.')}>Save name</button><Note k="name"/>
        <label>New password<input type="password" minLength={6} value={pw} onChange={e=>setPw(e.target.value)} placeholder="At least 6 characters"/></label>
        <button className="secondary-btn" disabled={busy==='pw'||pw.length<6} onClick={()=>run('pw',async()=>{await onChangePassword(pw);setPw('');},'Password changed.')}>Change password</button><Note k="pw"/>
      </div>
      <div className="panel settings-card"><h3>Family · {family.name}</h3>
        <div className="member-list">{members.map(m=><div key={m.id}><span>{m.full_name||'Member'}{m.id===me.id?' (you)':''}{m.id===family.owner_id?' · owner':''}</span>{isOwner&&m.id!==me.id&&<button className="text-btn danger" onClick={()=>window.confirm(`Remove ${m.full_name||'this member'} from the family?`)&&run('members',()=>onRemoveMember(m.id),'Member removed.')}>Remove</button>}</div>)}</div>
        <Note k="members"/>
        <div className="notice">Invite code: <b>{family.invite_code}</b> <button className="text-btn" onClick={copy}>{copied?'Copied':'Copy'}</button></div>
        <button className="secondary-btn danger-btn" disabled={busy==='leave'} onClick={()=>window.confirm(`Leave "${family.name}"? You will lose access to its transactions unless you rejoin with the invite code. You can then join or create another family.`)&&run('leave',onLeaveFamily,'')}>Leave family</button><Note k="leave"/>
      </div>
      <div className="panel settings-card"><h3>Backup &amp; restore</h3>
        <p className="hint">Download a copy of all {transactions.length} transactions, or restore from a FamilyFin backup file. Restoring skips entries that already exist.</p>
        <div className="btn-row"><button className="secondary-btn" onClick={exportJson}><Download size={15}/> Backup (JSON)</button><button className="secondary-btn" onClick={exportCsv}><Download size={15}/> Export (CSV)</button>
        <label className="secondary-btn file-btn"><Upload size={15}/> Restore<input type="file" accept=".json,application/json" onChange={restore} hidden/></label></div><Note k="backup"/>
      </div>
    </div></div>;
}
function TransactionModal({onClose,onSave,initial}) {
  const [form,setForm]=useState(initial?{title:initial.title,amount:String(initial.amount),category:initial.category,member:'You',date:initial.date,type:initial.type,method:initial.method||'UPI'}:{title:'',amount:'',category:'Grocery',member:'You',date:today(),type:'expense',method:'UPI'});
  const update=(key,value)=>setForm(p=>({...p,[key]:value}));
  const submit=e=>{e.preventDefault();if(!form.title.trim()||Number(form.amount)<=0)return;onSave({...form,amount:Number(form.amount)});};
  return <div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&onClose()}><form className="modal" onSubmit={submit}><div className="modal-head"><div><h2>{initial?'Edit transaction':'Add transaction'}</h2><p>{initial?'Update the details below':'Record income or an expense'}</p></div><button type="button" className="icon-btn" onClick={onClose}><X/></button></div><div className="type-switch"><button type="button" className={form.type==='expense'?'chosen':''} onClick={()=>setForm(p=>({...p,type:'expense',category:'Grocery'}))}>Expense</button><button type="button" className={form.type==='income'?'chosen':''} onClick={()=>setForm(p=>({...p,type:'income',category:'Salary'}))}>Income</button></div><label>Transaction name<input required autoFocus value={form.title} onChange={e=>update('title',e.target.value)} placeholder="e.g. Grocery shopping"/></label><label>Amount (₹)<input required type="number" min="1" value={form.amount} onChange={e=>update('amount',e.target.value)} placeholder="Enter amount"/></label><div className="form-row"><label>Category<select value={form.category} onChange={e=>update('category',e.target.value)}>{(form.type==='income'?['Salary','Business','Other']:EXPENSE_CATEGORIES).map(x=><option key={x}>{x}</option>)}</select></label></div><div className="form-row"><label>Date<input type="date" value={form.date} onChange={e=>update('date',e.target.value)}/></label><label>Payment method<select value={form.method} onChange={e=>update('method',e.target.value)}>{['UPI','Cash','Card','Bank'].map(x=><option key={x}>{x}</option>)}</select></label></div><div className="modal-actions"><button type="button" className="secondary-btn" onClick={onClose}>Cancel</button><button className="primary-btn" type="submit">{initial?'Save changes':'Save transaction'}</button></div></form></div>;
}
