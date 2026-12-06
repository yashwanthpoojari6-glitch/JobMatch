import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from '../components/LanguageSwitcher';
import API from '../api/axios';
import {
  ShieldCheck,
  Code2,
  ExternalLink,
  Award,
  Loader2,
  AlertCircle,
  Sparkles,
  ArrowRight,
} from 'lucide-react';

const GithubIcon = ({ className = 'h-4 w-4' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
    />
  </svg>
);

export default function VerifyProfileRedirect() {
  const { t } = useTranslation();
  const { slug } = useParams();
  const [loading, setLoading] = useState(true);
  const [student, setStudent] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let isMounted = true;
    const fetchStudent = async () => {
      try {
        setLoading(true);
        const res = await API.get(`/students/verify/${slug}`);
        if (isMounted) {
          if (res.data?.success && res.data.student) {
            setStudent(res.data.student);
          } else {
            setError(t('publicProfile.studentPendingErr', 'Student profile not found or verification is pending.'));
          }
        }
      } catch (err) {
        if (isMounted) {
          setError(err.response?.data?.message || t('publicProfile.linkResolveFail', 'Verification link could not be resolved.'));
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    if (slug) fetchStudent();
    return () => {
      isMounted = false;
    };
  }, [slug, t]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F3F1EC] flex flex-col items-center justify-center p-6 text-stone-700">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-700 mb-3" />
        <p className="text-sm font-semibold text-stone-600">{t('publicProfile.verifyingCredentials', 'Verifying student developer credentials…')}</p>
      </div>
    );
  }

  if (error || !student) {
    return (
      <div className="min-h-screen bg-[#F3F1EC] flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-3xl border border-stone-200 p-8 text-center shadow-lg space-y-4">
          <div className="h-12 w-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h2 className="text-xl font-bold text-stone-900">{t('publicProfile.linkNotFound', 'Verification Link Not Found')}</h2>
          <p className="text-xs text-stone-500 leading-relaxed">
            {error || t('publicProfile.linkNotFoundDesc', 'This student verification link is either invalid, still pending link verification, or has been unlinked.')}
          </p>
          <div className="pt-2">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-stone-800 transition"
            >
              {t('publicProfile.goToPortal', 'Go to Portal')} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { name, college, degree, headline, arenaScore, leetcode, github, skills } = student;

  return (
    <div className="min-h-screen bg-[#F3F1EC] flex flex-col items-center justify-center px-4 py-12 selection:bg-emerald-600 selection:text-white">
      <div className="max-w-xl w-full bg-white rounded-[32px] border border-stone-200/90 p-8 shadow-[0_20px_50px_-15px_rgba(20,25,35,0.08)] space-y-6">
        
        {/* Verification Shield Header */}
        <div className="flex items-center justify-between pb-4 border-b border-stone-100 flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <span className="text-[10px] font-black tracking-wider text-emerald-800 uppercase block">
                {t('publicProfile.verifiedStudentDev', 'Verified Student Developer')}
              </span>
              <span className="text-xs text-stone-500 font-mono">verify/{student.verificationSlug}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200/80 px-3 py-1 text-xs font-black text-amber-900">
              <Award className="h-3.5 w-3.5 text-amber-600" />
              <span>{arenaScore} Arena XP</span>
            </div>
            <LanguageSwitcher variant="light" />
          </div>
        </div>

        {/* Student Identity */}
        <div>
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-2xl bg-stone-900 text-white flex items-center justify-center text-lg font-black shadow-xs">
              {name?.charAt(0)?.toUpperCase()}
            </div>
            <div>
              <h1 className="text-xl font-black text-stone-900">{name}</h1>
              <p className="text-xs text-stone-500">
                {college} {degree && `• ${degree}`}
              </p>
            </div>
          </div>
          {headline && (
            <p className="mt-3 text-xs text-stone-600 italic bg-stone-50 rounded-xl p-3 border border-stone-100">
              &ldquo;{headline}&rdquo;
            </p>
          )}
        </div>

        {/* Verified Accounts Strip */}
        <div className="space-y-3">
          <h3 className="text-xs font-bold text-stone-700 tracking-wider uppercase">
            {t('publicProfile.connectedCodingProfiles', 'Connected Coding Profiles')}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* LeetCode Verified */}
            {leetcode?.ownershipVerified ? (
              <a
                href={`https://leetcode.com/u/${leetcode.username}`}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 hover:bg-amber-50 transition group flex flex-col justify-between"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-bold text-xs text-amber-900">
                    <Code2 className="h-4 w-4 text-amber-700" />
                    <span>LeetCode</span>
                  </div>
                  <ExternalLink className="h-3 w-3 text-stone-400 group-hover:text-amber-900" />
                </div>
                <div className="mt-2">
                  <p className="text-xs font-mono font-bold text-stone-900">@{leetcode.username}</p>
                  <p className="text-[11px] text-stone-600 mt-0.5">
                    {t('publicProfile.problemsSolved', { count: leetcode.totalSolved, defaultValue: '{{count}} problems solved' })}
                  </p>
                </div>
                <div className="mt-2 pt-2 border-t border-amber-200/50 flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                  <ShieldCheck className="h-3 w-3" />
                  <span>{t('publicProfile.ownershipVerified', 'Ownership Verified')}</span>
                </div>
              </a>
            ) : (
              <div className="rounded-2xl border border-dashed border-stone-200 p-4 text-xs text-stone-400 flex items-center justify-center">
                {t('publicProfile.leetcodeNotConnected', 'LeetCode not connected')}
              </div>
            )}

            {/* GitHub Verified */}
            {github?.ownershipVerified ? (
              <a
                href={`https://github.com/${github.username}`}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-2xl border border-stone-200 bg-stone-50 p-4 hover:bg-stone-100 transition group flex flex-col justify-between"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-bold text-xs text-stone-900">
                    <GithubIcon className="h-4 w-4 text-stone-900" />
                    <span>GitHub</span>
                  </div>
                  <ExternalLink className="h-3 w-3 text-stone-400 group-hover:text-stone-900" />
                </div>
                <div className="mt-2">
                  <p className="text-xs font-mono font-bold text-stone-900">@{github.username}</p>
                  <p className="text-[11px] text-stone-600 mt-0.5">
                    {t('publicProfile.reposStars', { repos: github.publicRepos, stars: github.totalStars, defaultValue: '{{repos}} repos · {{stars}} stars' })}
                  </p>
                </div>
                <div className="mt-2 pt-2 border-t border-stone-200/60 flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                  <ShieldCheck className="h-3 w-3" />
                  <span>{t('publicProfile.ownershipVerified', 'Ownership Verified')}</span>
                </div>
              </a>
            ) : (
              <div className="rounded-2xl border border-dashed border-stone-200 p-4 text-xs text-stone-400 flex items-center justify-center">
                {t('publicProfile.githubNotConnected', 'GitHub not connected')}
              </div>
            )}
          </div>
        </div>

        {/* Skills */}
        {skills && skills.length > 0 && (
          <div className="space-y-1.5">
            <h3 className="text-xs font-bold text-stone-700 tracking-wider uppercase">{t('profile.coreSkills', 'Core Skills')}</h3>
            <div className="flex flex-wrap gap-1.5">
              {skills.map((s, idx) => (
                <span
                  key={idx}
                  className="rounded-lg bg-stone-100 border border-stone-200/60 px-2.5 py-1 text-xs font-medium text-stone-800"
                >
                  {s}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Verification Guarantee & Footer */}
        <div className="pt-4 border-t border-stone-100 flex items-center justify-between gap-3 flex-wrap">
          <p className="text-[11px] text-stone-500 max-w-xs leading-tight">
            {t('publicProfile.cryptoVerifiedNote', 'Cryptographically verified by the Student Arena portal to prevent fake claims and ensure authentic developer statistics.')}
          </p>
          <Link
            to="/login"
            className="inline-flex items-center gap-1 rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-stone-800 transition"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            <span>{t('publicProfile.joinStudentArena', 'Join Student Arena')}</span>
          </Link>
        </div>

      </div>
    </div>
  );
}
