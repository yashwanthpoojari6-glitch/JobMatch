import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Globe, Lock, ShieldCheck, CheckCircle2, Loader2 } from 'lucide-react';
import API from '../../api/axios';
import { useAuth } from '../../context/AuthContext';

export default function DmPrivacyCard({ compact = false }) {
  const { t } = useTranslation();
  const { user, updateUser } = useAuth();
  const [savingDm, setSavingDm] = useState(false);
  const [savingAccount, setSavingAccount] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  const currentDmMode = user?.dmPrivacy === 'followers_only' ? 'followers_only' : 'public';
  const isPrivateAccount = Boolean(user?.isPrivateAccount);

  const showSaved = (label) => {
    setSavedNotice(label);
    setTimeout(() => setSavedNotice(''), 2500);
  };

  const handleSelectDm = async (nextMode) => {
    if (savingDm || nextMode === currentDmMode) return;
    setSavingDm(true);
    setSavedNotice('');
    try {
      const res = await API.patch('/social/dm-privacy', { dmPrivacy: nextMode });
      if (res.data?.success) {
        updateUser({ dmPrivacy: res.data.dmPrivacy });
        showSaved(t('social.dmSaved', 'DM privacy updated.'));
      }
    } catch (err) {
      console.error('updateDmPrivacy Error:', err);
    } finally {
      setSavingDm(false);
    }
  };

  const handleSelectAccountPrivacy = async (nextPrivate) => {
    if (savingAccount || nextPrivate === isPrivateAccount) return;
    setSavingAccount(true);
    setSavedNotice('');
    try {
      const res = await API.patch('/social/account-privacy', {
        isPrivateAccount: nextPrivate,
      });
      if (res.data?.success) {
        if (res.data.user) {
          updateUser(res.data.user);
        } else {
          updateUser({ isPrivateAccount: res.data.isPrivateAccount });
        }
        showSaved(
          res.data.isPrivateAccount
            ? t('social.privateAccount', 'Private Account')
            : t('social.publicAccount', 'Public Account')
        );
      }
    } catch (err) {
      console.error('updateAccountPrivacy Error:', err);
    } finally {
      setSavingAccount(false);
    }
  };

  return (
    <div
      className={`rounded-xl border border-slate-200/90 bg-white space-y-4 ${
        compact ? 'p-3.5' : 'p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)]'
      }`}
    >
      {/* Section 1: Account Privacy (Public vs Private / Follow Requests) */}
      <div>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className={`${compact ? 'text-xs' : 'text-sm'} font-extrabold text-slate-900`}>
              {t('social.accountPrivacy', 'Account Privacy')}
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {t(
                'social.accountPrivacyDesc',
                'Choose whether people need your approval to follow you.'
              )}
            </p>
          </div>
          {savingDm || savingAccount ? (
            <Loader2 className="h-4 w-4 animate-spin text-[#16A34A] shrink-0" />
          ) : savedNotice ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10.5px] font-bold text-[#15803D] shrink-0">
              <CheckCircle2 className="h-3 w-3" />
              <span>{savedNotice}</span>
            </span>
          ) : null}
        </div>

        <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => handleSelectAccountPrivacy(false)}
            disabled={savingAccount}
            className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition cursor-pointer ${
              !isPrivateAccount
                ? 'border-[#16A34A] bg-emerald-50/70 ring-1 ring-[#16A34A]/20'
                : 'border-slate-200 bg-[#F8FAFC] hover:bg-slate-50'
            }`}
          >
            <div
              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
                !isPrivateAccount
                  ? 'bg-[#16A34A] border-[#16A34A] text-white'
                  : 'bg-white border-slate-200 text-slate-500'
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-slate-900">
                {t('social.publicAccount', 'Public Account')}
              </div>
              <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
                {t(
                  'social.publicAccountDesc',
                  'Anyone can follow your profile immediately without approval.'
                )}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleSelectAccountPrivacy(true)}
            disabled={savingAccount}
            className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition cursor-pointer ${
              isPrivateAccount
                ? 'border-[#16A34A] bg-emerald-50/70 ring-1 ring-[#16A34A]/20'
                : 'border-slate-200 bg-[#F8FAFC] hover:bg-slate-50'
            }`}
          >
            <div
              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
                isPrivateAccount
                  ? 'bg-[#16A34A] border-[#16A34A] text-white'
                  : 'bg-white border-slate-200 text-slate-500'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-slate-900">
                {t('social.privateAccount', 'Private Account')}
              </div>
              <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
                {t(
                  'social.privateAccountDesc',
                  'Only people you approve can follow you and view your following feed status.'
                )}
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* Section 2: Direct Message Privacy */}
      <div className="pt-3 border-t border-slate-100">
        <div>
          <h3 className={`${compact ? 'text-xs' : 'text-sm'} font-extrabold text-slate-900`}>
            {t('social.dmPrivacy', 'Direct Message Privacy')}
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {t('social.dmPrivacyDesc', 'Control who can send you private 1-on-1 messages.')}
          </p>
        </div>

        <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => handleSelectDm('public')}
            disabled={savingDm}
            className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition cursor-pointer ${
              currentDmMode === 'public'
                ? 'border-[#16A34A] bg-emerald-50/70 ring-1 ring-[#16A34A]/20'
                : 'border-slate-200 bg-[#F8FAFC] hover:bg-slate-50'
            }`}
          >
            <div
              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
                currentDmMode === 'public'
                  ? 'bg-[#16A34A] border-[#16A34A] text-white'
                  : 'bg-white border-slate-200 text-slate-500'
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-slate-900">
                {t('social.dmPublic', 'Public (Everyone)')}
              </div>
              <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
                {t('social.dmPublicDesc', 'Any registered member can message you directly.')}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleSelectDm('followers_only')}
            disabled={savingDm}
            className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition cursor-pointer ${
              currentDmMode === 'followers_only'
                ? 'border-[#16A34A] bg-emerald-50/70 ring-1 ring-[#16A34A]/20'
                : 'border-slate-200 bg-[#F8FAFC] hover:bg-slate-50'
            }`}
          >
            <div
              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
                currentDmMode === 'followers_only'
                  ? 'bg-[#16A34A] border-[#16A34A] text-white'
                  : 'bg-white border-slate-200 text-slate-500'
              }`}
            >
              <Lock className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-slate-900">
                {t('social.dmFollowersOnly', 'Followers Only')}
              </div>
              <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
                {t(
                  'social.dmFollowersOnlyDesc',
                  'Users must follow your profile before sending a message.'
                )}
              </p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
