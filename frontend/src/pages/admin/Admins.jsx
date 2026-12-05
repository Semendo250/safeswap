import { useContext, useEffect, useState } from 'react';
import { AuthContext } from '../../context/AuthContext';
import { getAdmins, addAdmin, changeAdminRole, revokeAdmin } from '../../api/admin.api';
import { SkList } from '../../components/Skeleton';
import {
  PageShell,
  Chip,
  Notice,
  Modal,
  ConfirmDialog,
  btn,
  errText,
  fmtDate,
} from '../../components/admin/AdminUi';

const ROLE_TONE = { owner: 'gold', moderator: 'teal', finance: 'success', support: 'muted' };

// Asks for a required reason. For owner roles it also needs an "I understand" tick.
function ActionDialog({ title, message, confirmLabel, ownerWarning, onConfirm, onCancel }) {
  const [reason, setReason] = useState('');
  const [tick, setTick] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const blocked = reason.trim().length < 3 || (ownerWarning && !tick);

  async function submit() {
    if (busy || blocked) return;
    setBusy(true);
    setError('');
    try {
      await onConfirm(reason.trim(), tick);
    } catch (err) {
      setError(errText(err));
      setBusy(false);
    }
  }

  return (
    <Modal title={title} onClose={onCancel} busy={busy}>
      {message && (
        <p style={{ margin: '0 0 12px', fontSize: 14, color: 'var(--color-muted)', lineHeight: 1.5 }}>{message}</p>
      )}
      {ownerWarning && (
        <label
          style={{
            display: 'flex',
            gap: 8,
            alignItems: 'flex-start',
            margin: '0 0 12px',
            padding: '10px 12px',
            borderRadius: 8,
            fontSize: 13,
            lineHeight: 1.4,
            background: 'var(--color-warning-bg)',
            color: 'var(--color-warning)',
          }}
        >
          <input
            type="checkbox"
            checked={tick}
            onChange={(e) => setTick(e.target.checked)}
            style={{ width: 'auto', minWidth: 0, marginTop: 2 }}
          />
          <span>
            I understand. An owner has full control, including sending M-Pesa payouts, and no other owner can
            change or remove them.
          </span>
        </label>
      )}
      <textarea
        rows={3}
        maxLength={300}
        placeholder="Reason (required)"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        style={{ marginBottom: 10 }}
      />
      {error && <p style={{ color: 'var(--color-warning)', fontSize: 13, margin: '0 0 10px' }}>{error}</p>}
      <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
        <button type="button" onClick={onCancel} disabled={busy} style={btn('outline', { padding: '9px 16px' })}>
          Cancel
        </button>
        <button
          type="button"
          onClick={submit}
          disabled={busy || blocked}
          style={btn('primary', { padding: '9px 16px' })}
        >
          {busy ? 'Working...' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export default function Admins() {
  const { hasPermission } = useContext(AuthContext);

  const [admins, setAdmins] = useState([]);
  const [roles, setRoles] = useState([]);
  const [meId, setMeId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const [email, setEmail] = useState('');
  const [newRole, setNewRole] = useState('moderator');
  const [formError, setFormError] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [change, setChange] = useState(null); // { admin, role }
  const [revoke, setRevoke] = useState(null); // admin

  const allowed = hasPermission('admins.manage');

  useEffect(() => {
    if (!allowed) return undefined;
    let cancelled = false;
    setLoading(true);
    setError('');
    getAdmins()
      .then((res) => {
        if (cancelled) return;
        setAdmins(res.data.admins || []);
        setRoles(res.data.roles || []);
        setMeId(res.data.meId || '');
      })
      .catch((err) => {
        if (!cancelled) setError(errText(err, 'Could not load the admins.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [allowed, reloadKey]);

  if (!allowed) {
    return (
      <PageShell title="Admins">
        <Notice tone="warning">Only the owner can manage admins.</Notice>
      </PageShell>
    );
  }

  const roleOf = (value) => roles.find((r) => r.value === value);
  const roleLabel = (value) => (roleOf(value) ? roleOf(value).label : value || 'No role');
  const newRoleInfo = roleOf(newRole);

  function startAdd(e) {
    e.preventDefault();
    const clean = email.trim();
    if (!clean || !clean.includes('@')) {
      setFormError('Enter the email of an existing, approved user.');
      return;
    }
    setFormError('');
    setAddOpen(true);
  }

  async function doAdd(reason, tick) {
    const res = await addAdmin({ email: email.trim(), adminRole: newRole, reason, confirmSecondOwner: tick });
    setAddOpen(false);
    setEmail('');
    setNotice(res.data.message || 'Admin added.');
    setReloadKey((k) => k + 1);
  }

  async function doChange(reason, tick) {
    const res = await changeAdminRole(change.admin._id, {
      adminRole: change.role,
      reason,
      confirmSecondOwner: tick,
    });
    setChange(null);
    setNotice(res.data.message || 'Role changed.');
    setReloadKey((k) => k + 1);
  }

  async function doRevoke(reason) {
    const res = await revokeAdmin(revoke._id, reason);
    setRevoke(null);
    setNotice(res.data.message || 'Admin access removed.');
    setReloadKey((k) => k + 1);
  }

  return (
    <PageShell
      title="Admins"
      subtitle="Add admins, change what they can do, or remove their access. Changes apply on their very next action."
    >
      <style>{`
        .adm-form { display: grid; gap: 10px; padding: 14px; border: 1px solid var(--color-border);
          border-radius: 12px; background: var(--color-card); margin-bottom: 16px; }
        .adm-form h3 { margin: 0; font-size: 15px; text-align: left; }
        .adm-form-row { display: flex; gap: 10px; flex-wrap: wrap; }
        .adm-form-row > * { flex: 1 1 200px; min-width: 0; }
        .adm-role-note { margin: 0; font-size: 12px; color: var(--color-muted); line-height: 1.4; }

        .adm-card { border: 1px solid var(--color-border); border-radius: 12px; padding: 14px;
          margin-bottom: 12px; background: var(--color-card); }
        .adm-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; flex-wrap: wrap; }
        .adm-name { margin: 0; font-size: 15px; font-weight: 600; word-break: break-word; }
        .adm-email { margin: 2px 0 0; font-size: 13px; color: var(--color-muted); word-break: break-all; }
        .adm-meta { margin: 8px 0 0; font-size: 12px; color: var(--color-muted); }
        .adm-actions { display: flex; gap: 10px; align-items: center; flex-wrap: wrap;
          margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--color-border); }
        .adm-actions select { width: auto; min-width: 150px; flex: 0 1 200px; }
        .adm-note { margin: 10px 0 0; font-size: 12px; color: var(--color-muted); }

        .adm-empty { text-align: center; padding: 32px 16px; border: 1px dashed var(--color-border);
          border-radius: 12px; color: var(--color-muted); }
      `}</style>

      {notice && (
        <Notice tone="success" onClose={() => setNotice('')}>
          {notice}
        </Notice>
      )}
      {error && <Notice tone="warning">{error}</Notice>}

      <form className="adm-form" onSubmit={startAdd}>
        <h3>Add an admin</h3>
        <div className="adm-form-row">
          <input
            type="email"
            placeholder="Email of an existing user"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="off"
          />
          <select value={newRole} onChange={(e) => setNewRole(e.target.value)} aria-label="Role">
            {roles.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
        {newRoleInfo && <p className="adm-role-note">{newRoleInfo.description}</p>}
        {formError && <p style={{ margin: 0, fontSize: 13, color: 'var(--color-warning)' }}>{formError}</p>}
        <div>
          <button type="submit" style={btn('primary')} disabled={roles.length === 0}>
            Add admin
          </button>
        </div>
      </form>

      {loading && admins.length === 0 && <SkList count={3} photo={0} />}

      {!loading && !error && admins.length === 0 && (
        <div className="adm-empty">
          <p style={{ margin: 0, fontSize: 14 }}>No admins yet.</p>
        </div>
      )}

      {admins.map((a) => {
        const isMe = a._id === meId;
        const isOwner = a.adminRole === 'owner';
        return (
          <div key={a._id} className="adm-card">
            <div className="adm-head">
              <div style={{ minWidth: 0 }}>
                <p className="adm-name">
                  {a.fullName}
                  {isMe ? ' (you)' : ''}
                </p>
                <p className="adm-email">{a.email}</p>
              </div>
              <Chip tone={ROLE_TONE[a.adminRole] || 'muted'}>{roleLabel(a.adminRole)}</Chip>
            </div>
            <p className="adm-meta">Joined {fmtDate(a.createdAt)}</p>

            {isMe ? null : isOwner ? (
              <p className="adm-note">An owner cannot be changed or removed by another owner.</p>
            ) : (
              <div className="adm-actions">
                <select
                  value={a.adminRole || ''}
                  onChange={(e) => {
                    if (e.target.value && e.target.value !== a.adminRole) {
                      setChange({ admin: a, role: e.target.value });
                    }
                  }}
                  aria-label={`Change role for ${a.fullName}`}
                >
                  {!a.adminRole && <option value="">No role</option>}
                  {roles.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
                <button type="button" style={btn('danger')} onClick={() => setRevoke(a)}>
                  Revoke
                </button>
              </div>
            )}
          </div>
        );
      })}

      {addOpen && (
        <ActionDialog
          title="Add admin"
          message={`Give ${email.trim()} the ${roleLabel(newRole)} role? ${
            newRoleInfo ? newRoleInfo.description : ''
          }`}
          confirmLabel="Add admin"
          ownerWarning={newRole === 'owner'}
          onConfirm={doAdd}
          onCancel={() => setAddOpen(false)}
        />
      )}

      {change && (
        <ActionDialog
          title="Change role"
          message={`Change ${change.admin.fullName} from ${roleLabel(change.admin.adminRole)} to ${roleLabel(
            change.role
          )}?`}
          confirmLabel="Change role"
          ownerWarning={change.role === 'owner'}
          onConfirm={doChange}
          onCancel={() => setChange(null)}
        />
      )}

      {revoke && (
        <ConfirmDialog
          title="Revoke admin access"
          message={`${revoke.fullName} will lose all admin access on their very next action. They stay on SafeSwap as a normal user.`}
          confirmLabel="Revoke access"
          danger
          askReason="required"
          onConfirm={doRevoke}
          onCancel={() => setRevoke(null)}
        />
      )}
    </PageShell>
  );
}