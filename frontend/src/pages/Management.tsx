import { useState, useEffect, useRef, FormEvent } from 'react';
import { Plus, Pencil, Trash2, X, ToggleLeft, ToggleRight, ImagePlus, Loader2, Users, Package } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '@/context/AuthContext';
import api from '@/lib/api';
import type { Product, Category, StaffUser, Permission } from '@/types';

/* ─── Products ─── */

const CATEGORIES: { value: Category; label: string }[] = [
  { value: 'STARTER',    label: 'Starter' },
  { value: 'MAIN_COURSE',label: 'Main Course' },
  { value: 'DESSERT',    label: 'Dessert' },
  { value: 'DRINK',      label: 'Drink' },
  { value: 'OTHER',      label: 'Other' },
];
const CATEGORY_LABEL: Record<Category, string> = Object.fromEntries(
  CATEGORIES.map(c => [c.value, c.label])
) as Record<Category, string>;

type ImageMode = 'file' | 'url';
interface ProductForm { name: string; category: Category; price: string; available: boolean; imageUrl: string | null }
const EMPTY_PRODUCT: ProductForm = { name: '', category: 'MAIN_COURSE', price: '', available: true, imageUrl: null };

/* ─── Staff ─── */

const PERMISSIONS: { value: Permission; label: string }[] = [
  { value: 'DINING_ROOM', label: 'Dining Room' },
  { value: 'KITCHEN',     label: 'Kitchen'     },
  { value: 'MANAGEMENT',  label: 'Management'  },
];
const PERM_STYLE: Record<Permission, string> = {
  DINING_ROOM: 'bg-amber-100 text-amber-800',
  KITCHEN:     'bg-sky-100 text-sky-800',
  MANAGEMENT:  'bg-violet-100 text-violet-800',
};

interface UserForm { name: string; email: string; password: string; permissions: Permission[] }
const EMPTY_USER: UserForm = { name: '', email: '', password: '', permissions: [] };

type Tab = 'products' | 'staff';

export default function Management() {
  const { user: me } = useAuth();
  const [tab, setTab] = useState<Tab>('products');

  const [products, setProducts]   = useState<Product[]>([]);
  const [showProdForm, setShowProdForm] = useState(false);
  const [editProd, setEditProd]   = useState<Product | null>(null);
  const [prodForm, setProdForm]   = useState<ProductForm>(EMPTY_PRODUCT);
  const [savingProd, setSavingProd] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [imageMode, setImageMode] = useState<ImageMode>('file');
  const [urlInput, setUrlInput]   = useState('');
  const [filterCat, setFilterCat] = useState<Category | 'ALL'>('ALL');
  const fileInputRef              = useRef<HTMLInputElement>(null);

  const [staff, setStaff]         = useState<StaffUser[]>([]);
  const [showUserForm, setShowUserForm] = useState(false);
  const [editUser, setEditUser]   = useState<StaffUser | null>(null);
  const [userForm, setUserForm]   = useState<UserForm>(EMPTY_USER);
  const [savingUser, setSavingUser] = useState(false);

  useEffect(() => {
    api.get<Product[]>('/products').then(r => setProducts(r.data));
    api.get<StaffUser[]>('/users').then(r => setStaff(r.data));
  }, []);


  function openCreateProd() { setEditProd(null); setProdForm(EMPTY_PRODUCT); setImageMode('file'); setUrlInput(''); setShowProdForm(true); }
  function openEditProd(p: Product) {
    setEditProd(p);
    setProdForm({ name: p.name, category: p.category, price: String(p.price), available: p.available, imageUrl: p.imageUrl ?? null });
    const external = !!p.imageUrl && !p.imageUrl.startsWith('/uploads/');
    setImageMode(external ? 'url' : 'file');
    setUrlInput(external ? (p.imageUrl ?? '') : '');
    setShowProdForm(true);
  }
  function closeProdForm() { setShowProdForm(false); setEditProd(null); }

  function switchImageMode(mode: ImageMode) { setImageMode(mode); setProdForm(f => ({ ...f, imageUrl: null })); setUrlInput(''); }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const { data } = await api.post<{ url: string }>('/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setProdForm(f => ({ ...f, imageUrl: data.url }));
    } catch { toast.error('Upload failed'); }
    finally { setUploading(false); if (fileInputRef.current) fileInputRef.current.value = ''; }
  }

  async function handleProdSubmit(e: FormEvent) {
    e.preventDefault();
    const price = parseFloat(prodForm.price);
    if (isNaN(price) || price <= 0) { toast.error('Invalid price'); return; }
    setSavingProd(true);
    try {
      const payload = { name: prodForm.name, category: prodForm.category, price, available: prodForm.available, imageUrl: prodForm.imageUrl };
      if (editProd) {
        const { data } = await api.patch<Product>(`/products/${editProd.id}`, payload);
        setProducts(prev => prev.map(p => p.id === data.id ? data : p));
        toast.success('Product updated');
      } else {
        const { data } = await api.post<Product>('/products', payload);
        setProducts(prev => [...prev, data]);
        toast.success('Product created');
      }
      closeProdForm();
    } catch { toast.error('Error saving product'); }
    finally { setSavingProd(false); }
  }

  async function toggleAvailable(p: Product) {
    try {
      const { data } = await api.patch<Product>(`/products/${p.id}`, { available: !p.available });
      setProducts(prev => prev.map(x => x.id === data.id ? data : x));
    } catch { toast.error('Error updating availability'); }
  }

  async function deleteProduct(id: string) {
    if (!confirm('Delete this product?')) return;
    try {
      await api.delete(`/products/${id}`);
      setProducts(prev => prev.filter(p => p.id !== id));
      toast.success('Product deleted');
    } catch { toast.error('Error deleting product'); }
  }

  const filtered = filterCat === 'ALL' ? products : products.filter(p => p.category === filterCat);


  function openCreateUser() { setEditUser(null); setUserForm(EMPTY_USER); setShowUserForm(true); }
  function openEditUser(u: StaffUser) {
    setEditUser(u);
    setUserForm({ name: u.name, email: u.email, password: '', permissions: u.permissions });
    setShowUserForm(true);
  }
  function closeUserForm() { setShowUserForm(false); setEditUser(null); }

  function togglePerm(p: Permission) {
    setUserForm(f => ({
      ...f,
      permissions: f.permissions.includes(p) ? f.permissions.filter(x => x !== p) : [...f.permissions, p],
    }));
  }

  async function handleUserSubmit(e: FormEvent) {
    e.preventDefault();
    if (userForm.permissions.length === 0) { toast.error('Select at least one permission'); return; }
    if (userForm.password.length > 0 && userForm.password.length < 6) { toast.error('Password must be at least 6 characters'); return; }
    setSavingUser(true);
    try {
      const payload: Record<string, unknown> = { name: userForm.name, email: userForm.email, permissions: userForm.permissions };
      if (userForm.password) payload.password = userForm.password;

      if (editUser) {
        const { data } = await api.patch<StaffUser>(`/users/${editUser.id}`, payload);
        setStaff(prev => prev.map(u => u.id === data.id ? data : u));
        toast.success('Staff member updated');
      } else {
        if (!userForm.password) { toast.error('Password is required'); return; }
        const { data } = await api.post<StaffUser>('/users', { ...payload, password: userForm.password });
        setStaff(prev => [...prev, data].sort((a, b) => a.name.localeCompare(b.name)));
        toast.success('Staff member created');
      }
      closeUserForm();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg ?? 'Error saving staff member');
    } finally { setSavingUser(false); }
  }

  async function deleteUser(u: StaffUser) {
    if (!confirm(`Delete account for ${u.name}?`)) return;
    try {
      await api.delete(`/users/${u.id}`);
      setStaff(prev => prev.filter(x => x.id !== u.id));
      toast.success('Account deleted');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg ?? 'Error deleting account');
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Management</h1>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 rounded-xl p-1 mb-6 w-fit">
        <button onClick={() => setTab('products')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            tab === 'products' ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-700'
          }`}>
          <Package size={16} /> Products
        </button>
        <button onClick={() => setTab('staff')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            tab === 'staff' ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-700'
          }`}>
          <Users size={16} /> Staff
        </button>
      </div>

      {tab === 'products' && (
        <>
          <div className="flex items-center justify-between mb-4">
            <div className="flex gap-2 flex-wrap">
              {[{ value: 'ALL' as const, label: 'All' }, ...CATEGORIES].map(c => (
                <button key={c.value} onClick={() => setFilterCat(c.value)}
                  className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                    filterCat === c.value ? 'bg-brand-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}>
                  {c.label}
                </button>
              ))}
            </div>
            <button onClick={openCreateProd}
              className="flex items-center gap-2 bg-brand-600 text-white px-4 py-2 rounded-lg hover:bg-brand-700 text-sm font-medium">
              <Plus size={16} /> New Product
            </button>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold text-gray-600">Photo</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-600">Name</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-600">Category</th>
                  <th className="px-4 py-3 text-right font-semibold text-gray-600">Price</th>
                  <th className="px-4 py-3 text-center font-semibold text-gray-600">Available</th>
                  <th className="px-4 py-3 text-right font-semibold text-gray-600">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.length === 0 && (
                  <tr><td colSpan={6} className="py-10 text-center text-gray-400">No products</td></tr>
                )}
                {filtered.map(p => (
                  <tr key={p.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-2">
                      {p.imageUrl
                        ? <img src={p.imageUrl} alt={p.name} className="w-10 h-10 rounded-lg object-cover" />
                        : <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center text-gray-300"><ImagePlus size={16} /></div>}
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-900">{p.name}</td>
                    <td className="px-4 py-3"><span className="bg-gray-100 text-gray-600 px-2 py-0.5 rounded text-xs">{CATEGORY_LABEL[p.category]}</span></td>
                    <td className="px-4 py-3 text-right font-semibold text-brand-600">€{p.price.toFixed(2)}</td>
                    <td className="px-4 py-3 text-center">
                      <button onClick={() => toggleAvailable(p)} className="inline-flex">
                        {p.available ? <ToggleRight size={24} className="text-green-500" /> : <ToggleLeft size={24} className="text-gray-400" />}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-2">
                        <button onClick={() => openEditProd(p)} className="p-1.5 hover:bg-gray-100 rounded-md text-gray-500 hover:text-brand-600"><Pencil size={15} /></button>
                        <button onClick={() => deleteProduct(p.id)} className="p-1.5 hover:bg-red-50 rounded-md text-gray-500 hover:text-red-500"><Trash2 size={15} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'staff' && (
        <>
          <div className="flex justify-end mb-4">
            <button onClick={openCreateUser}
              className="flex items-center gap-2 bg-brand-600 text-white px-4 py-2 rounded-lg hover:bg-brand-700 text-sm font-medium">
              <Plus size={16} /> New Staff Member
            </button>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold text-gray-600">Name</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-600">Email</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-600">Access</th>
                  <th className="px-4 py-3 text-right font-semibold text-gray-600">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {staff.length === 0 && (
                  <tr><td colSpan={4} className="py-10 text-center text-gray-400">No staff members</td></tr>
                )}
                {staff.map(u => (
                  <tr key={u.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 font-medium text-gray-900">
                      {u.name}
                      {u.id === me?.id && <span className="ml-2 text-xs text-gray-400">(you)</span>}
                    </td>
                    <td className="px-4 py-3 text-gray-600">{u.email}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1 flex-wrap">
                        {u.permissions.map(p => (
                          <span key={p} className={`text-xs font-medium px-2 py-0.5 rounded-full ${PERM_STYLE[p]}`}>
                            {PERMISSIONS.find(x => x.value === p)?.label}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-2">
                        <button onClick={() => openEditUser(u)} className="p-1.5 hover:bg-gray-100 rounded-md text-gray-500 hover:text-brand-600"><Pencil size={15} /></button>
                        <button
                          onClick={() => deleteUser(u)}
                          disabled={u.id === me?.id}
                          className="p-1.5 hover:bg-red-50 rounded-md text-gray-500 hover:text-red-500 disabled:opacity-30 disabled:pointer-events-none">
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {showProdForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b sticky top-0 bg-white">
              <h2 className="text-lg font-bold">{editProd ? 'Edit Product' : 'New Product'}</h2>
              <button onClick={closeProdForm}><X size={20} /></button>
            </div>
            <form onSubmit={handleProdSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Photo</label>
                <div className="flex rounded-lg border border-gray-200 overflow-hidden mb-3 text-sm">
                  {(['file', 'url'] as ImageMode[]).map(m => (
                    <button key={m} type="button" onClick={() => switchImageMode(m)}
                      className={`flex-1 py-1.5 font-medium transition-colors ${imageMode === m ? 'bg-brand-600 text-white' : 'text-gray-500 hover:bg-gray-50'}`}>
                      {m === 'file' ? 'File' : 'URL'}
                    </button>
                  ))}
                </div>
                <div className="flex items-start gap-3">
                  <div className="flex-none relative">
                    {prodForm.imageUrl ? (
                      <>
                        <img src={prodForm.imageUrl} alt="preview" className="w-20 h-20 rounded-xl object-cover border border-gray-200" />
                        <button type="button" onClick={() => { setProdForm(f => ({ ...f, imageUrl: null })); setUrlInput(''); }}
                          className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center">
                          <X size={10} />
                        </button>
                      </>
                    ) : (
                      <div className="w-20 h-20 rounded-xl border-2 border-dashed border-gray-200 flex items-center justify-center text-gray-300">
                        <ImagePlus size={22} />
                      </div>
                    )}
                  </div>
                  <div className="flex-1">
                    {imageMode === 'file' ? (
                      <>
                        <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                        <button type="button" disabled={uploading} onClick={() => fileInputRef.current?.click()}
                          className="flex items-center gap-2 text-sm border border-gray-300 rounded-lg px-3 py-2 hover:bg-gray-50 disabled:opacity-60 w-full justify-center">
                          {uploading ? <><Loader2 size={14} className="animate-spin" /> Uploading…</> : <><ImagePlus size={14} /> {prodForm.imageUrl ? 'Change photo' : 'Choose file'}</>}
                        </button>
                        <p className="text-xs text-gray-400 mt-1 text-center">PNG, JPG up to 3 MB</p>
                      </>
                    ) : (
                      <>
                        <input type="url" placeholder="https://example.com/photo.jpg" value={urlInput}
                          onChange={e => { const v = e.target.value; setUrlInput(v); setProdForm(f => ({ ...f, imageUrl: v.trim() || null })); }}
                          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none" />
                        <p className="text-xs text-gray-400 mt-1">Preview updates as you type the URL</p>
                      </>
                    )}
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                <input required value={prodForm.name} onChange={e => setProdForm(f => ({ ...f, name: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                <select value={prodForm.category} onChange={e => setProdForm(f => ({ ...f, category: e.target.value as Category }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none">
                  {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Price (€)</label>
                <input required type="number" step="0.01" min="0.01" value={prodForm.price}
                  onChange={e => setProdForm(f => ({ ...f, price: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none" />
              </div>
              <div className="flex items-center gap-3">
                <input type="checkbox" id="avail" checked={prodForm.available} onChange={e => setProdForm(f => ({ ...f, available: e.target.checked }))} className="w-4 h-4 accent-brand-600" />
                <label htmlFor="avail" className="text-sm font-medium text-gray-700">Available</label>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={closeProdForm} className="flex-1 border border-gray-300 text-gray-700 py-2 rounded-lg hover:bg-gray-50 text-sm font-medium">Cancel</button>
                <button type="submit" disabled={savingProd || uploading} className="flex-1 bg-brand-600 text-white py-2 rounded-lg hover:bg-brand-700 disabled:opacity-60 text-sm font-medium">
                  {savingProd ? 'Saving…' : (editProd ? 'Save' : 'Create')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showUserForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between p-5 border-b">
              <h2 className="text-lg font-bold">{editUser ? 'Edit Staff Member' : 'New Staff Member'}</h2>
              <button onClick={closeUserForm}><X size={20} /></button>
            </div>
            <form onSubmit={handleUserSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                <input required value={userForm.name} onChange={e => setUserForm(f => ({ ...f, name: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <input required type="email" value={userForm.email} onChange={e => setUserForm(f => ({ ...f, email: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Password {editUser && <span className="text-gray-400 font-normal">(leave blank to keep current)</span>}
                </label>
                <input type="password" required={!editUser} value={userForm.password}
                  onChange={e => setUserForm(f => ({ ...f, password: e.target.value }))}
                  placeholder={editUser ? '••••••' : 'Minimum 6 characters'}
                  className={`w-full border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none ${
                    userForm.password.length > 0 && userForm.password.length < 6
                      ? 'border-red-400 bg-red-50'
                      : 'border-gray-300'
                  }`} />
                {userForm.password.length > 0 && userForm.password.length < 6 && (
                  <p className="text-xs text-red-500 mt-1">Password must be at least 6 characters</p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Permissions</label>
                <div className="space-y-2">
                  {PERMISSIONS.map(p => (
                    <label key={p.value} className="flex items-center gap-3 cursor-pointer">
                      <input type="checkbox" checked={userForm.permissions.includes(p.value)} onChange={() => togglePerm(p.value)}
                        className="w-4 h-4 accent-brand-600 rounded" />
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${PERM_STYLE[p.value]}`}>{p.label}</span>
                      <span className="text-sm text-gray-600">
                        {p.value === 'DINING_ROOM' && 'Table order registration and cart'}
                        {p.value === 'KITCHEN'     && 'Kitchen kanban and order preparation'}
                        {p.value === 'MANAGEMENT'  && 'Product and staff management'}
                      </span>
                    </label>
                  ))}
                </div>
                {userForm.permissions.length === 0 && (
                  <p className="text-xs text-red-500 mt-1">Select at least one permission</p>
                )}
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={closeUserForm} className="flex-1 border border-gray-300 text-gray-700 py-2 rounded-lg hover:bg-gray-50 text-sm font-medium">Cancel</button>
                <button type="submit" disabled={savingUser} className="flex-1 bg-brand-600 text-white py-2 rounded-lg hover:bg-brand-700 disabled:opacity-60 text-sm font-medium">
                  {savingUser ? 'Saving…' : (editUser ? 'Save' : 'Create')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
