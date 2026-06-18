/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { usePos } from "../contexts/PosContext";
import { useLanguage } from "../contexts/LanguageContext";
import { GlassCard } from "../components/GlassCard";
import { GlassButton } from "../components/GlassButton";
import { GlassInput } from "../components/GlassInput";
import { UserRole, User } from "../types";
import { KeyRound, ShieldAlert, Plus, Edit2, Trash2, X, AlertTriangle } from "lucide-react";

export const UsersPage: React.FC = () => {
  const { users, addUser, updateUser, deleteUser, currentUser } = usePos();
  const { t } = useLanguage();

  const isCashier = currentUser?.role === UserRole.CASHIER;

  // Add user modal form
  const [isOpen, setIsOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<UserRole>(UserRole.CASHIER);
  const [password, setPassword] = useState("");
  const [userToDelete, setUserToDelete] = useState<User | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isCashier) return;

    if (editingUser) {
      updateUser({
        id: editingUser.id,
        username: username.trim(),
        fullName: fullName.trim(),
        role,
        password: password.trim() || undefined
      });
    } else {
      addUser({
        username: username.trim(),
        fullName: fullName.trim(),
        role,
        password: password.trim() || "password"
      });
    }

    setIsOpen(false);
    setEditingUser(null);
    setUsername("");
    setFullName("");
    setRole(UserRole.CASHIER);
    setPassword("");
  };

  const handleEditClick = (usr: User) => {
    setEditingUser(usr);
    setUsername(usr.username);
    setFullName(usr.fullName);
    setRole(usr.role);
    setPassword(usr.password || "password");
    setIsOpen(true);
  };

  const handleDelete = (id: string) => {
    if (isCashier) return;
    const found = users.find(u => u.id === id);
    if (found) {
      setUserToDelete(found);
    }
  };

  return (
    <div className="flex flex-col gap-6 p-1">
      
      {/* Informative Security role restriction notice */}
      <div className="bg-amber-500/10 border border-amber-500/20 text-slate-800 p-4 rounded-xl flex items-start gap-3 text-xs font-semibold">
        <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div className="flex flex-col gap-1.5">
          <span className="font-bold">{t("userTitle")}</span>
          <p className="text-slate-600/90 leading-relaxed">{t("userRestrictionNotice")}</p>
        </div>
      </div>

      {/* Main card */}
      <GlassCard id="users-access-control-card" className="flex flex-col gap-4">
        
        {/* Header rail */}
        <div className="flex justify-between items-center border-b pb-4">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-indigo-500 animate-pulse shrink-0" />
            <h3 className="text-sm font-bold text-slate-800">حسابات وبياعي الكاشير المعتمدين</h3>
          </div>
          
          {!isCashier && (
            <GlassButton id="add-user-modal-trigger" onClick={() => {
              setEditingUser(null);
              setUsername("");
              setFullName("");
              setRole(UserRole.CASHIER);
              setPassword("password");
              setIsOpen(true);
            }} variant="primary" className="flex items-center gap-1.5 text-xs font-bold leading-none py-2.5">
              <Plus className="w-4 h-4" />
              <span>{t("userAdd")}</span>
            </GlassButton>
          )}
        </div>

        {/* Users table */}
        <div className="overflow-x-auto w-full">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200/50 text-slate-400 font-bold">
                <th className="py-3 px-4 text-right ltr:text-left">שם משתמש / Username</th>
                <th className="py-3 px-4 text-right ltr:text-left">שם מלא / Full Name</th>
                <th className="py-3 px-4 text-right ltr:text-left">סיסמה / Password</th>
                <th className="py-3 px-4 text-right ltr:text-left">{t("userRole")}</th>
                <th className="py-3 px-4 text-center">{t("actions")}</th>
              </tr>
            </thead>
            <tbody>
              {users.map((usr) => (
                <tr id={`user-list-row-${usr.id}`} key={usr.id} className="border-b border-slate-200/20 hover:bg-white/30 text-slate-700 font-semibold h-11">
                  <td className="py-3 px-4 font-bold font-mono text-slate-900">@{usr.username}</td>
                  <td className="py-3 px-4 font-bold text-slate-700">{usr.fullName}</td>
                  <td className="py-3 px-4 font-mono font-bold text-indigo-600 bg-indigo-50/20 rounded px-1.5 py-0.5 text-[11px] inline-block mt-2">{usr.password || "password"}</td>
                  <td className="py-3 px-4">
                    <span className={`px-2.5 py-1 rounded text-[10px] font-bold ${
                      usr.role === UserRole.ADMIN ? "bg-blue-500/10 text-blue-700" : "bg-slate-100 text-slate-500"
                    }`}>
                      {usr.role === UserRole.ADMIN ? t("userRoleAdmin") : t("userRoleCashier")}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center">
                    {!isCashier ? (
                      <div className="flex justify-center gap-1.5">
                        <button 
                          id={`edit-user-btn-${usr.id}`}
                          onClick={() => handleEditClick(usr)} 
                          className="p-1 px-2.5 bg-blue-500/10 text-blue-600 hover:bg-blue-500/25 rounded transition-all"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button 
                          id={`delete-user-btn-${usr.id}`}
                          onClick={() => handleDelete(usr.id)} 
                          disabled={usr.username === "admin" || usr.username === "cashier"}
                          className="p-1 px-2.5 bg-rose-500/10 text-rose-600 hover:bg-rose-500/25 rounded transition-all disabled:opacity-30 disabled:pointer-events-none"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-[10px] text-slate-400">Locked</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

      </GlassCard>

      {/* 📃 ADD USER MODAL FORM */}
      {isOpen && (
        <div id="user-form-modal-overlay" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm select-none animate-fade-in">
          <GlassCard id="user-form-panel" className="max-w-md w-full bg-white border rounded-2xl p-6 shadow-2xl flex flex-col gap-4">
            <div className="flex justify-between items-center border-b pb-3 shrink-0 font-sans">
              <h3 className="font-bold text-sm text-slate-800">{editingUser ? t("userEdit") : t("userAdd")}</h3>
              <button id="close-user-form-modal" onClick={() => {
                setIsOpen(false);
                setEditingUser(null);
              }} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4 font-sans text-right">
              <GlassInput 
                id="modal-user-username"
                label="שם משתמש / Username"
                placeholder="مثال: a_ahmadi"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />

              <GlassInput 
                id="modal-user-password"
                label="كلمة مرور الدخول / Account Password *"
                placeholder="أدخل كلمة مرور الحساب"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />

              <GlassInput 
                id="modal-user-fullname"
                label="الاسم الكامل للموظف / Employee Full Name"
                placeholder="مثال: عبدالرحمن أحمد"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />

              <div className="flex flex-col gap-1 w-full text-xs font-bold text-slate-500 font-sans text-right">
                <label className="mb-1.5">{t("userRole")}</label>
                <select
                  id="modal-user-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full bg-slate-100/40 hover:bg-slate-100/60 border border-slate-200 rounded-xl px-3 py-2 text-slate-700 outline-none focus:bg-white focus:border-blue-400 transition-all font-bold text-xs disabled:opacity-50 text-right"
                >
                  <option value={UserRole.CASHIER}>{t("userRoleCashier")}</option>
                  <option value={UserRole.ADMIN}>{t("userRoleAdmin")}</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 mt-2 border-t pt-4">
                <GlassButton id="modal-user-cancel" onClick={() => setIsOpen(false)}>{t("cancel")}</GlassButton>
                <GlassButton id="modal-user-save" type="submit" variant="primary">{t("save")}</GlassButton>
              </div>
            </form>
          </GlassCard>
        </div>
      )}

      {/* 🗑️ CUSTOM CONFIRM DELETE USER DIALOG */}
      {userToDelete && (
        <div id="custom-delete-user-dialog" className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm select-none">
          <GlassCard id="delete-user-dialog-panel" className="max-w-sm w-full bg-white border border-rose-200 rounded-2xl p-6 shadow-2xl flex flex-col gap-4 text-right">
            <h4 className="text-sm font-bold text-rose-600 font-sans tracking-tight">تأكيد حذف المستخدم</h4>
            <p className="text-xs text-slate-600 font-medium font-sans leading-relaxed">
              هل أنت متأكد من رغبتك في حذف المستخدم <span className="font-bold text-slate-900">"{userToDelete.fullName || userToDelete.username}"</span>؟ لا يمكن التراجع عن هذا الإجراء.
            </p>
            <div className="flex justify-end gap-2 mt-2">
              <GlassButton 
                id="cancel-delete-user-btn"
                onClick={() => setUserToDelete(null)}
                className="px-4 py-2 text-xs font-bold font-sans"
              >
                {t("cancel")}
              </GlassButton>
              <GlassButton 
                id="confirm-delete-user-btn"
                onClick={() => {
                  deleteUser(userToDelete.id);
                  setUserToDelete(null);
                }}
                variant="primary"
                className="px-6 py-2 text-xs font-bold font-sans !bg-rose-600 text-white hover:bg-rose-700"
              >
                حذف
              </GlassButton>
            </div>
          </GlassCard>
        </div>
      )}

    </div>
  );
};
