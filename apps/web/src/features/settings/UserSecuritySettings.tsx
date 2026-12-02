import React, { useEffect, useState } from 'react';
import { apiClient } from '../../lib/api-client';
import { EspoListResponse } from '../../types/espocrm';

type User = { id: string; userName: string; name?: string; firstName?: string; lastName?: string; emailAddress?: string; isActive?: boolean; rolesNames?: string[] };
type Role = { id: string; name: string; exportPermission?: string; massUpdatePermission?: string; data?: Record<string, unknown>; fieldData?: Record<string, Record<string, string>> };
type Team = { id: string; name: string; parentId?: string; parentName?: string };
type Tab = 'users' | 'roles' | 'groups';

const roleScope = (role: Role, scope: string): Record<string, string> => {
  const value = role.data?.[scope];
  return value && typeof value === 'object' ? value as Record<string, string> : {};
};

export const UserSecuritySettings: React.FC = () => {
  const [tab, setTab] = useState<Tab>('users');
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [activeState, setActiveState] = useState(true);
  const [userName, setUserName] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [roleExport, setRoleExport] = useState(false);
  const [roleDealEdit, setRoleDealEdit] = useState(false);
  const [roleDealAmount, setRoleDealAmount] = useState(false);
  const [roleImport, setRoleImport] = useState(false);
  const [roleMassUpdate, setRoleMassUpdate] = useState(false);
  const [roleActivityEdit, setRoleActivityEdit] = useState(false);
  const [roleCareCardEdit, setRoleCareCardEdit] = useState(false);
  const [roleDealReassign, setRoleDealReassign] = useState(false);
  const [visibility, setVisibility] = useState<Record<string, 'own' | 'team'>>({ Contact: 'own', Account: 'own', Opportunity: 'own' });
  const [newRoleName, setNewRoleName] = useState('');
  const [newTeamName, setNewTeamName] = useState('');
  const [teamParentId, setTeamParentId] = useState('');
  const [selectedTeamId, setSelectedTeamId] = useState('');
  const [selectedTeamUsers, setSelectedTeamUsers] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const [userList, roleList, teamList] = await Promise.all([
        apiClient.get<EspoListResponse<User>>('/User?maxSize=200&orderBy=name&order=asc'),
        apiClient.get<EspoListResponse<Role>>('/Role?maxSize=200&orderBy=name&order=asc'),
        apiClient.get<EspoListResponse<Team>>('/Team?maxSize=200&orderBy=name&order=asc'),
      ]);
      setUsers(userList.list || []); setRoles(roleList.list || []); setTeams(teamList.list || []);
      const role = roleList.list?.find((item) => item.id === selectedRoleId) || roleList.list?.[0];
      if (role) { setSelectedRoleId(role.id); setRoleExport(role.exportPermission === 'yes'); setRoleMassUpdate(role.massUpdatePermission === 'yes'); setRoleImport(role.data?.Import === true); setRoleDealEdit(['all', 'team', 'own'].includes(roleScope(role, 'Opportunity').edit || '')); setRoleActivityEdit(['all', 'team', 'own'].includes(roleScope(role, 'Task').edit || '')); setRoleCareCardEdit(['all', 'team', 'own'].includes(roleScope(role, 'BidarCareCard').edit || '')); setRoleDealAmount(role.fieldData?.Opportunity?.amount !== 'no'); setRoleDealReassign(role.fieldData?.Opportunity?.assignedUserId !== 'no'); setVisibility({ Contact: roleScope(role, 'Contact').read === 'team' ? 'team' : 'own', Account: roleScope(role, 'Account').read === 'team' ? 'team' : 'own', Opportunity: roleScope(role, 'Opportunity').read === 'team' ? 'team' : 'own' }); }
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'دریافت کاربران ناموفق بود.'); }
  };
  useEffect(() => { void load(); }, []);

  const invite = async () => {
    if (!userName.trim() || !firstName.trim() || !email.trim() || !mobile.trim()) { setError('نام کاربری، نام، ایمیل و شماره موبایل الزامی هستند.'); return; }
    setSaving(true); setError('');
    try {
      const created = await apiClient.post<User>('/User', { userName: userName.trim(), firstName: firstName.trim(), lastName: lastName.trim(), emailAddress: email.trim(), phoneNumber: mobile.trim(), isActive: false });
      if (selectedRoleId && created.id) await apiClient.post(`/User/${created.id}/roles`, { id: selectedRoleId });
      if (created.id) await apiClient.post('/BidarUserInvitation', { userId: created.id, phoneNumber: mobile.trim() });
      setUserName(''); setFirstName(''); setLastName(''); setEmail(''); setMobile(''); setSelectedRoleId(''); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'ثبت دعوت کاربر ناموفق بود.'); }
    finally { setSaving(false); }
  };

  const createRole = async () => {
    if (!newRoleName.trim()) { setError('نام نقش الزامی است.'); return; }
    setSaving(true); setError('');
    try { await apiClient.post('/Role', { name: newRoleName.trim() }); setNewRoleName(''); await load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'ساخت نقش ناموفق بود.'); }
    finally { setSaving(false); }
  };

  const saveRolePermissions = async () => {
    const role = roles.find((item) => item.id === selectedRoleId);
    if (!role) { setError('ابتدا یک نقش انتخاب کنید.'); return; }
    setSaving(true); setError('');
    try {
      const data = {
        ...(role.data || {}),
        Contact: { ...roleScope(role, 'Contact'), read: visibility.Contact },
        Account: { ...roleScope(role, 'Account'), read: visibility.Account },
        Opportunity: { ...roleScope(role, 'Opportunity'), read: visibility.Opportunity, edit: roleDealEdit ? 'all' : 'no' },
        Task: { ...roleScope(role, 'Task'), edit: roleActivityEdit ? 'all' : 'no' },
        BidarCareCard: { ...roleScope(role, 'BidarCareCard'), edit: roleCareCardEdit ? 'all' : 'no' },
        Import: roleImport,
      };
      const fieldData = { ...(role.fieldData || {}), Opportunity: { ...(role.fieldData?.Opportunity || {}), amount: roleDealAmount ? 'yes' : 'no', assignedUserId: roleDealReassign ? 'yes' : 'no' } };
      await apiClient.put(`/Role/${role.id}`, { exportPermission: roleExport ? 'yes' : 'no', massUpdatePermission: roleMassUpdate ? 'yes' : 'no', data, fieldData });
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'ذخیره دسترسی نقش ناموفق بود.'); }
    finally { setSaving(false); }
  };

  const toggleUser = async (user: User) => {
    try { await apiClient.put(`/User/${user.id}`, { isActive: user.isActive === false }); await load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'تغییر وضعیت کاربر ناموفق بود.'); }
  };

  const createTeam = async () => {
    if (!newTeamName.trim()) { setError('نام گروه الزامی است.'); return; }
    setSaving(true); setError('');
    try { await apiClient.post('/Team', { name: newTeamName.trim(), ...(teamParentId ? { parentId: teamParentId } : {}) }); setNewTeamName(''); setTeamParentId(''); await load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'ساخت گروه ناموفق بود.'); }
    finally { setSaving(false); }
  };
  const addTeamUsers = async () => {
    if (!selectedTeamId || !selectedTeamUsers.length) { setError('گروه و حداقل یک کاربر را انتخاب کنید.'); return; }
    setSaving(true); setError('');
    try { for (const userId of selectedTeamUsers) await apiClient.post(`/Team/${selectedTeamId}/users`, { id: userId }); setSelectedTeamUsers([]); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'افزودن اعضای گروه ناموفق بود.'); }
    finally { setSaving(false); }
  };

  return <section className="space-y-4" dir="rtl">
    <header><h2 className="text-lg font-bold">کاربران و امنیت</h2><p className="text-sm text-slate-500">مدیریت وضعیت کاربران و تعریف نقش‌های کاری</p></header>
    <div role="tablist" className="flex gap-2 border-b"><button type="button" role="tab" aria-selected={tab === 'users'} onClick={() => setTab('users')} className="px-3 py-2 text-sm">کاربران</button><button type="button" role="tab" aria-selected={tab === 'roles'} onClick={() => setTab('roles')} className="px-3 py-2 text-sm">نقش‌های عملیاتی</button><button type="button" role="tab" aria-selected={tab === 'groups'} onClick={() => setTab('groups')} className="px-3 py-2 text-sm">گروه‌های مشاهده</button></div>
    {tab === 'users' ? <>
      <div className="grid gap-3 rounded-xl border bg-white p-4 dark:bg-slate-900 sm:grid-cols-2" aria-label="دعوت کاربر">
        <label className="space-y-1 text-sm">نام کاربری<input aria-label="نام کاربری جدید" value={userName} onChange={(event) => setUserName(event.target.value)} className="w-full rounded border p-2" /></label>
        <label className="space-y-1 text-sm">نام<input aria-label="نام جدید" value={firstName} onChange={(event) => setFirstName(event.target.value)} className="w-full rounded border p-2" /></label>
        <label className="space-y-1 text-sm">نام خانوادگی<input aria-label="نام خانوادگی جدید" value={lastName} onChange={(event) => setLastName(event.target.value)} className="w-full rounded border p-2" /></label>
        <label className="space-y-1 text-sm">ایمیل<input aria-label="ایمیل جدید" type="email" value={email} onChange={(event) => setEmail(event.target.value)} dir="ltr" className="w-full rounded border p-2" /></label>
        <label className="space-y-1 text-sm">موبایل<input aria-label="موبایل جدید" inputMode="tel" value={mobile} onChange={(event) => setMobile(event.target.value)} dir="ltr" className="w-full rounded border p-2" /></label>
        <label className="space-y-1 text-sm">نقش<select aria-label="نقش کاربر جدید" value={selectedRoleId} onChange={(event) => setSelectedRoleId(event.target.value)} className="w-full rounded border p-2"><option value="">بدون نقش اختصاصی</option>{roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select></label>
        <button type="button" disabled={saving} onClick={() => void invite()} className="self-end rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">ارسال دعوتنامه و کد فعال‌سازی</button>
      </div>
      <div className="flex gap-2"><button type="button" aria-pressed={activeState} onClick={() => setActiveState(true)} className="rounded border px-3 py-1.5 text-xs">فعال ({users.filter((user) => user.isActive !== false).length})</button><button type="button" aria-pressed={!activeState} onClick={() => setActiveState(false)} className="rounded border px-3 py-1.5 text-xs">غیر فعال ({users.filter((user) => user.isActive === false).length})</button></div>
      <ul className="divide-y rounded-xl border">{users.filter((user) => (user.isActive !== false) === activeState).map((user) => <li key={user.id} className="flex items-center justify-between gap-3 p-3 text-sm"><span>{user.name || `${user.firstName || ''} ${user.lastName || ''}`} <span className="text-xs text-slate-500">{user.emailAddress || user.userName}</span></span><div className="flex items-center gap-2"><span className="text-xs text-slate-500">{user.rolesNames?.join('، ')}</span><button type="button" onClick={() => void toggleUser(user)} className="rounded border px-2 py-1 text-xs">{user.isActive === false ? 'فعال‌سازی' : 'غیرفعال‌سازی'}</button></div></li>)}</ul>
    </> : tab === 'roles' ? <>
      <div className="flex gap-2 rounded-xl border bg-white p-4 dark:bg-slate-900"><label className="flex-1 space-y-1 text-sm">نام نقش جدید<input aria-label="نام نقش جدید" value={newRoleName} onChange={(event) => setNewRoleName(event.target.value)} className="w-full rounded border p-2" /></label><button type="button" disabled={saving} onClick={() => void createRole()} className="self-end rounded-lg bg-emerald-600 px-4 py-2 text-sm text-white">ساخت نقش</button></div>
      <label className="block text-sm">نقش<select aria-label="نقش برای ویرایش" value={selectedRoleId} onChange={(event) => { const id = event.target.value; setSelectedRoleId(id); const role = roles.find((item) => item.id === id); setRoleExport(role?.exportPermission === 'yes'); setRoleMassUpdate(role?.massUpdatePermission === 'yes'); setRoleImport(role?.data?.Import === true); setRoleDealEdit(role ? ['all', 'team', 'own'].includes(roleScope(role, 'Opportunity').edit || '') : false); setRoleActivityEdit(role ? ['all', 'team', 'own'].includes(roleScope(role, 'Task').edit || '') : false); setRoleCareCardEdit(role ? ['all', 'team', 'own'].includes(roleScope(role, 'BidarCareCard').edit || '') : false); setRoleDealAmount(role?.fieldData?.Opportunity?.amount !== 'no'); setRoleDealReassign(role?.fieldData?.Opportunity?.assignedUserId !== 'no'); setVisibility({ Contact: role && roleScope(role, 'Contact').read === 'team' ? 'team' : 'own', Account: role && roleScope(role, 'Account').read === 'team' ? 'team' : 'own', Opportunity: role && roleScope(role, 'Opportunity').read === 'team' ? 'team' : 'own' }); }} className="w-full rounded border p-2">{roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select></label>
      <div className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2"><label className="flex gap-2 text-sm"><input aria-label="اجازه اکسپورت" type="checkbox" checked={roleExport} onChange={(event) => setRoleExport(event.target.checked)} />اجازه اکسپورت</label><label className="flex gap-2 text-sm"><input aria-label="اجازه ایمپورت" type="checkbox" checked={roleImport} onChange={(event) => setRoleImport(event.target.checked)} />اجازه ایمپورت</label><label className="flex gap-2 text-sm"><input aria-label="اجازه عملیات گروهی" type="checkbox" checked={roleMassUpdate} onChange={(event) => setRoleMassUpdate(event.target.checked)} />اجازه عملیات گروهی</label><label className="flex gap-2 text-sm"><input aria-label="اجازه ویرایش معامله" type="checkbox" checked={roleDealEdit} onChange={(event) => setRoleDealEdit(event.target.checked)} />اجازه ویرایش معامله</label><label className="flex gap-2 text-sm"><input aria-label="مدیریت فعالیت‌ها" type="checkbox" checked={roleActivityEdit} onChange={(event) => setRoleActivityEdit(event.target.checked)} />مدیریت فعالیت‌ها</label><label className="flex gap-2 text-sm"><input aria-label="مدیریت کارت‌های مراقبت" type="checkbox" checked={roleCareCardEdit} onChange={(event) => setRoleCareCardEdit(event.target.checked)} />مدیریت کارت‌های مراقبت</label><label className="flex gap-2 text-sm"><input aria-label="تغییر مسئول معامله" type="checkbox" checked={roleDealReassign} onChange={(event) => setRoleDealReassign(event.target.checked)} />تغییر مسئول معامله</label><label className="flex gap-2 text-sm"><input aria-label="اجازه مشاهده مبلغ معاملات دیگران" type="checkbox" checked={roleDealAmount} onChange={(event) => setRoleDealAmount(event.target.checked)} />اجازه مشاهده مبلغ معاملات دیگران</label>{([['Contact', 'مشاهده اشخاص'], ['Account', 'مشاهده شرکت‌ها'], ['Opportunity', 'مشاهده معاملات']] as const).map(([entity, label]) => <label key={entity} className="text-sm">{label}<select aria-label={label} value={visibility[entity]} onChange={(event) => setVisibility((previous) => ({ ...previous, [entity]: event.target.value as 'own' | 'team' }))} className="w-full rounded border p-2"><option value="own">فقط مسئول</option><option value="team">مسئول و هم‌گروهی‌ها</option></select></label>)}<button type="button" disabled={saving || !selectedRoleId} onClick={() => void saveRolePermissions()} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm text-white">ذخیره دسترسی نقش</button></div>
      <ul className="divide-y rounded-xl border">{roles.map((role) => <li key={role.id} className="p-3 text-sm">{role.name}</li>)}</ul>
    </> : <>
      <div className="grid gap-3 rounded-xl border bg-white p-4 dark:bg-slate-900 sm:grid-cols-2"><label className="space-y-1 text-sm">نام گروه جدید<input aria-label="نام گروه جدید" value={newTeamName} onChange={(event) => setNewTeamName(event.target.value)} className="w-full rounded border p-2" /></label><label className="space-y-1 text-sm">گروه والد<select aria-label="گروه والد" value={teamParentId} onChange={(event) => setTeamParentId(event.target.value)} className="w-full rounded border p-2"><option value="">گروه اصلی</option>{teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}</select></label><button type="button" disabled={saving} onClick={() => void createTeam()} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm text-white">ساخت گروه مشاهده</button></div>
      <div className="grid gap-3 rounded-xl border bg-white p-4 dark:bg-slate-900 sm:grid-cols-3"><label className="space-y-1 text-sm">گروه<select aria-label="گروه اعضا" value={selectedTeamId} onChange={(event) => setSelectedTeamId(event.target.value)} className="w-full rounded border p-2"><option value="">انتخاب کنید</option>{teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}</select></label><label className="space-y-1 text-sm">کاربران<select aria-label="کاربران گروه" multiple value={selectedTeamUsers} onChange={(event) => setSelectedTeamUsers(Array.from(event.target.selectedOptions, (option) => option.value))} className="w-full rounded border p-2">{users.map((user) => <option key={user.id} value={user.id}>{user.name || user.userName}</option>)}</select></label><button type="button" disabled={saving} onClick={() => void addTeamUsers()} className="self-end rounded-lg border px-4 py-2 text-sm">افزودن اعضا</button></div>
      <ul className="divide-y rounded-xl border">{teams.map((team) => <li key={team.id} className="p-3 text-sm">{team.parentName ? `${team.parentName} ← ` : ''}{team.name}</li>)}</ul>
    </>}
    {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
  </section>;
};
