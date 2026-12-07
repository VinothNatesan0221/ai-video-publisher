"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Youtube,
  Instagram,
  Facebook,
  Plus,
  Trash2,
  CheckCircle,
  XCircle,
  Loader2,
  Shield,
  Key,
  ExternalLink,
} from "lucide-react";
import Layout from "@/components/Layout";

interface Token {
  id: string;
  email?: string;
  channelId?: string;
  accountId?: string;
  accountName?: string;
  name?: string;
  isActive: boolean;
  expiresAt?: string;
}

interface Account {
  id: string;
  email?: string;
  channelId?: string;
  name?: string;
}

export default function SettingsPage() {
  const [ytTokens, setYtTokens] = useState<Token[]>([]);
  const [metaTokens, setMetaTokens] = useState<Token[]>([]);
  const [igAccounts, setIgAccounts] = useState<Account[]>([]);
  const [fbAccounts, setFbAccounts] = useState<Account[]>([]);
  const [ytConfigured, setYtConfigured] = useState(false);
  const [metaConfigured, setMetaConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [ytError, setYtError] = useState<string | null>(null);
  const [metaError, setMetaError] = useState<string | null>(null);

  async function load() {
    try {
      const res = await fetch("/api/settings");
      const data = await res.json();
      setYtTokens(data.youtube.tokens || []);
      setMetaTokens(data.meta.tokens || []);
      setIgAccounts(data.meta.accounts.instagram || []);
      setFbAccounts(data.meta.accounts.facebook || []);
      setYtConfigured(data.youtube.configured);
      setMetaConfigured(data.meta.configured);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleConnect(provider: "youtube" | "meta") {
    const base = process.env.NEXT_PUBLIC_APP_URL || "";
    window.location.href = `${base}/api/auth/${provider}`;
  }

  async function handleDeleteToken(provider: "youtube" | "meta", id: string) {
    if (!confirm("Disconnect this account?")) return;
    setActionLoading(id);
    try {
      const res = await fetch(`/api/settings?provider=${provider}&id=${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      await load();
    } catch (err) {
      alert("Failed to disconnect");
    } finally {
      setActionLoading(null);
    }
  }

  async function handleSaveMetaAccount(type: "instagram" | "facebook", accountId: string) {
    // In a real app, this would create a per-account token entry
    alert(`${type} account ${accountId} selected for publishing.`);
  }

  return (
    <Layout>
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Settings</h1>
          <p className="text-sm text-slate-400">
            Connect publishing accounts and manage OAuth tokens. Tokens are stored encrypted.
          </p>
        </div>

        {/* YouTube */}
        <section className="card p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500/15">
                <Youtube className="h-5 w-5 text-red-400" />
              </div>
              <div>
                <h2 className="font-semibold">YouTube</h2>
                <p className="text-xs text-slate-400">Upload Shorts and Videos</p>
              </div>
            </div>
            <span className={ytConfigured ? "badge bg-emerald-500/15 text-emerald-300" : "badge bg-rose-500/15 text-rose-300"}>
              {ytConfigured ? "Configured" : "Not configured"}
            </span>
          </div>

          {!ytConfigured && (
            <div className="mt-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-sm">
              Add <code>YOUTUBE_CLIENT_ID</code> and <code>YOUTUBE_CLIENT_SECRET</code> to <code>.env</code> to enable.
            </div>
          )}

          {ytConfigured && (
            <div className="mt-4 flex gap-2">
              <button
                onClick={() => handleConnect("youtube")}
                disabled={actionLoading === "youtube"}
                className="btn btn-primary"
              >
                {actionLoading === "youtube" ? <Loader2 className="h-4 w-4 animate-spin" /> : <>+ Connect Account</>}
              </button>
              {ytError && <span className="self-center text-sm text-rose-300">{ytError}</span>}
            </div>
          )}

          {ytTokens.length > 0 && (
            <div className="mt-4 space-y-2">
              <h3 className="text-sm font-medium text-slate-300">Connected Channels</h3>
              {ytTokens.map((t) => (
                <div key={t.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-500/15">
                      <Youtube className="h-4 w-4 text-red-400" />
                    </div>
                    <div>
                      <div className="font-medium">{t.name || t.email || "YouTube Channel"}</div>
                      <div className="text-xs text-slate-400">{t.channelId || t.email}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={t.isActive ? "text-emerald-400" : "text-rose-400"}>
                      {t.isActive ? "Active" : "Expired"}
                    </span>
                    {t.expiresAt && (
                      <span className="text-xs text-slate-400">
                        Expires {new Date(t.expiresAt).toLocaleDateString()}
                      </span>
                    )}
                    <button
                      onClick={() => handleDeleteToken("youtube", t.id)}
                      disabled={actionLoading === t.id}
                      className="btn btn-ghost text-rose-300 hover:bg-rose-500/10"
                    >
                      {actionLoading === t.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Meta (Instagram + Facebook) */}
        <section className="card p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-fuchsia-500">
                <Instagram className="h-5 w-5 text-white" />
              </div>
              <div>
                <h2 className="font-semibold">Meta (Instagram & Facebook)</h2>
                <p className="text-xs text-slate-400">Publish Reels to Instagram Business and Facebook Pages</p>
              </div>
            </div>
            <span className={metaConfigured ? "badge bg-emerald-500/15 text-emerald-300" : "badge bg-rose-500/15 text-rose-300"}>
              {metaConfigured ? "Configured" : "Not configured"}
            </span>
          </div>

          {!metaConfigured && (
            <div className="mt-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-sm">
              Add <code>META_APP_ID</code> and <code>META_APP_SECRET</code> to <code>.env</code> to enable.
            </div>
          )}

          {metaConfigured && (
            <div className="mt-4 flex gap-2">
              <button
                onClick={() => handleConnect("meta")}
                disabled={actionLoading === "meta"}
                className="btn btn-primary"
              >
                {actionLoading === "meta" ? <Loader2 className="h-4 w-4 animate-spin" /> : <>+ Connect Meta Account</>}
              </button>
              {metaError && <span className="self-center text-sm text-rose-300">{metaError}</span>}
            </div>
          )}

          {metaTokens.length > 0 && (
            <div className="mt-4 space-y-2">
              <h3 className="text-sm font-medium text-slate-300">Connected Tokens</h3>
              {metaTokens.map((t) => (
                <div key={t.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-fuchsia-500">
                      <Instagram className="h-4 w-4 text-white" />
                    </div>
                    <div>
                      <div className="font-medium">{t.accountName || "Meta Account"}</div>
                      <div className="text-xs text-slate-400">{t.accountId}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={t.isActive ? "text-emerald-400" : "text-rose-400"}>
                      {t.isActive ? "Active" : "Expired"}
                    </span>
                    {t.expiresAt && (
                      <span className="text-xs text-slate-400">
                        Expires {new Date(t.expiresAt).toLocaleDateString()}
                      </span>
                    )}
                    <button
                      onClick={() => handleDeleteToken("meta", t.id)}
                      disabled={actionLoading === t.id}
                      className="btn btn-ghost text-rose-300 hover:bg-rose-500/10"
                    >
                      {actionLoading === t.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {(igAccounts.length > 0 || fbAccounts.length > 0) && (
            <div className="mt-4 space-y-4">
              {igAccounts.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-slate-300 flex items-center gap-2">
                    <Instagram className="h-4 w-4 text-fuchsia-400" />
                    Instagram Business Accounts
                  </h3>
                  <div className="mt-2 space-y-2">
                    {igAccounts.map((a) => (
                      <div key={a.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-fuchsia-500/15">
                            <Instagram className="h-4 w-4 text-fuchsia-400" />
                          </div>
                          <div>
                            <div className="font-medium">{a.name || a.id}</div>
                            <div className="text-xs text-slate-400">{a.id}</div>
                          </div>
                        </div>
                        <button
                          onClick={() => handleSaveMetaAccount("instagram", a.id)}
                          className="btn btn-secondary text-xs"
                        >
                          Select for Publishing
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {fbAccounts.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-slate-300 flex items-center gap-2">
                    <Facebook className="h-4 w-4 text-blue-400" />
                    Facebook Pages
                  </h3>
                  <div className="mt-2 space-y-2">
                    {fbAccounts.map((a) => (
                      <div key={a.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/15">
                            <Facebook className="h-4 w-4 text-blue-400" />
                          </div>
                          <div>
                            <div className="font-medium">{a.name || a.id}</div>
                            <div className="text-xs text-slate-400">{a.id}</div>
                          </div>
                        </div>
                        <button
                          onClick={() => handleSaveMetaAccount("facebook", a.id)}
                          className="btn btn-secondary text-xs"
                        >
                          Select for Publishing
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* App Info */}
        <section className="card p-5">
          <h2 className="font-semibold flex items-center gap-2">
            <Shield className="h-5 w-5" />
            App Configuration
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
              <label className="text-xs text-slate-400">LLM Model</label>
              <div className="font-mono text-sm">{process.env.NEXT_PUBLIC_LLM_MODEL || "gpt-4o-mini"}</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
              <label className="text-xs text-slate-400">Schedule Windows</label>
              <div className="font-mono text-sm">{process.env.NEXT_PUBLIC_SCHEDULE_WINDOWS || "09:00-11:00,14:00-17:00"}</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
              <label className="text-xs text-slate-400">Timezone</label>
              <div className="font-mono text-sm">{process.env.NEXT_PUBLIC_SCHEDULE_TZ || "Asia/Kolkata"}</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
              <label className="text-xs text-slate-400">App URL</label>
              <div className="font-mono text-sm truncate">{process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}</div>
            </div>
          </div>
        </section>
      </div>
    </Layout>
  );
}