"use client"

import { useEffect, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { signOut } from "next-auth/react"
import {
  Bell,
  Check,
  Download,
  FileSpreadsheet,
  FileText,
  Globe,
  Loader2,
  LogOut,
  RefreshCw,
  RotateCcw,
  Smartphone,
  Trash2,
  Upload,
} from "lucide-react"
import { useLanguage } from "@/contexts/LanguageContext"
import { usePwa } from "@/contexts/PwaContext"
import { useTransientMessage } from "@/hooks/useTransientMessage"
import {
  addCustomPlatform,
  addPlan,
  addStore,
  deleteCustomPlatform,
  deletePlan,
  deleteStore,
  exportUserCsv,
  exportUserData,
  importUserBackup,
  saveDefaultLibraryView,
} from "@/lib/actions/settings"
import {
  DEFAULT_LIBRARY_VIEW,
  areLibraryViewsEqual,
  type DefaultLibraryView,
} from "@/lib/library-filter"
import {
  LibraryFilterControls,
  type LibraryFilterOptionLists,
} from "@/components/library/LibraryFilterControls"
import { removeAvatar, updateProfile, uploadAvatar } from "@/lib/actions/account"
import { PageContainer } from "@/components/ui/PageShell"
import { SectionHeader } from "@/components/ui/SectionHeader"
import { InsetExpandableRow, InsetList, InsetRow } from "@/components/ui/InsetList"
import { Avatar } from "@/components/ui/Avatar"
import { Input } from "@/components/ui/Input"
import { Button } from "@/components/ui/Button"
import { FileInput } from "@/components/ui/FileInput"
import { AlertBanner } from "@/components/ui/AlertBanner"
import { Modal } from "@/components/ui/Modal"
import { SegmentedControl } from "@/components/ui/SegmentedControl"
import { IosInstallSteps, getInstallOutcomeMessageKey } from "@/components/pwa/IosInstallSteps"
import { SettingsAccountSection } from "./SettingsAccountSection"
import { TagManagerSection, type TagManagerItem } from "./TagManagerSection"

interface SettingsClientProps {
  initialProfile: {
    username: string
    displayName: string
    email: string
    avatarUrl: string | null
  }
  initialPlatforms: TagManagerItem[]
  initialStores: TagManagerItem[]
  initialPlans: TagManagerItem[]
  initialDefaultLibraryView: DefaultLibraryView
  libraryFilterOptions: LibraryFilterOptionLists
}

function downloadBlob(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function SettingsClient({
  initialProfile,
  initialPlatforms,
  initialStores,
  initialPlans,
  initialDefaultLibraryView,
  libraryFilterOptions,
}: SettingsClientProps) {
  const { language, setLanguage, t } = useLanguage()
  const {
    isStandalone,
    isIOSInstallable,
    canInstallPrompt,
    isInstalling,
    isPersistentStorage,
    notificationPermission,
    isPushSupported,
    isPushSubscribed,
    isPushBusy,
    triggerInstall,
    clearUserCache,
    clearOfflineCache,
    enablePushNotifications,
    disablePushNotifications,
    sendTestNotification,
  } = usePwa()
  const router = useRouter()

  // Profile state
  const [displayName, setDisplayName] = useState(initialProfile.displayName)
  const [savedDisplayName, setSavedDisplayName] = useState(initialProfile.displayName)
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialProfile.avatarUrl)
  const [isProfilePending, startProfileTransition] = useTransition()
  const [profileNotice, showProfileNotice, clearProfileNotice] =
    useTransientMessage<{ type: "success" | "error"; text: string }>(4000)

  // PWA feedback & storage estimate
  const [pwaFeedback, setPwaFeedback] = useState<string | null>(null)
  const [pushFeedback, setPushFeedback] = useState<string | null>(null)
  const [cacheUsageLabel, setCacheUsageLabel] = useState<string | null>(null)

  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.storage?.estimate) return
    navigator.storage
      .estimate()
      .then(({ usage }) => {
        if (typeof usage === "number" && usage > 0) {
          const mb = (usage / (1024 * 1024)).toFixed(1)
          setCacheUsageLabel(`${mb} MB`)
        }
      })
      .catch(() => {})
  }, [])

  // Default library view state
  const [draftLibraryView, setDraftLibraryView] = useState<DefaultLibraryView>(
    initialDefaultLibraryView
  )
  const [savedLibraryView, setSavedLibraryView] = useState<DefaultLibraryView>(
    initialDefaultLibraryView
  )
  const [isLibraryViewPending, startLibraryViewTransition] = useTransition()
  const [libraryViewNotice, showLibraryViewNotice, clearLibraryViewNotice] =
    useTransientMessage<{ type: "success" | "error"; text: string }>(4000)

  // Data export / import state
  const [isDataPending, startDataTransition] = useTransition()
  const [dataFeedback, showDataFeedback, clearDataFeedback] =
    useTransientMessage<{ type: "success" | "error"; text: string }>(6000)
  const [jsonModalOpen, setJsonModalOpen] = useState(false)
  const [jsonContent, setJsonContent] = useState<string | null>(null)

  const effectiveName = savedDisplayName || initialProfile.username

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault()
    clearProfileNotice()
    startProfileTransition(async () => {
      const res = await updateProfile(displayName)
      if (res.success) {
        const next = res.data?.displayName ?? ""
        setDisplayName(next)
        setSavedDisplayName(next)
        showProfileNotice({ type: "success", text: t("settings_profile_saved") }, { autoDismiss: true })
        router.refresh()
      } else {
        showProfileNotice({ type: "error", text: res.error || "Erro ao gardar." })
      }
    })
  }

  const handleAvatarFile = (file: File | undefined) => {
    if (!file) return
    clearProfileNotice()
    startProfileTransition(async () => {
      const fd = new FormData()
      fd.append("file", file)
      const res = await uploadAvatar(fd)
      if (res.success && res.data) {
        setAvatarUrl(res.data.avatarUrl)
        showProfileNotice({ type: "success", text: t("settings_profile_saved") }, { autoDismiss: true })
        router.refresh()
      } else {
        showProfileNotice({ type: "error", text: res.error || "Erro ao subir a foto." })
      }
    })
  }

  const handleRemoveAvatar = () => {
    clearProfileNotice()
    startProfileTransition(async () => {
      const res = await removeAvatar()
      if (res.success) {
        setAvatarUrl(null)
        router.refresh()
      } else {
        showProfileNotice({ type: "error", text: res.error || "Erro ao quitar a foto." })
      }
    })
  }

  const handleExportJson = () => {
    clearDataFeedback()
    startDataTransition(async () => {
      const res = await exportUserData()
      if (res.success && res.data) {
        const stamp = new Date().toISOString().slice(0, 10)
        downloadBlob(JSON.stringify(res.data, null, 2), `dex-backup-${stamp}.json`, "application/json")
        showDataFeedback({ type: "success", text: t("export_success") }, { autoDismiss: true })
      } else {
        showDataFeedback({ type: "error", text: res.error || "Erro ao exportar." })
      }
    })
  }

  const handleExportCsv = () => {
    clearDataFeedback()
    startDataTransition(async () => {
      const res = await exportUserCsv()
      if (res.success && res.csv) {
        const stamp = new Date().toISOString().slice(0, 10)
        downloadBlob(res.csv, `dex-biblioteca-${stamp}.csv`, "text/csv;charset=utf-8")
        showDataFeedback({ type: "success", text: t("export_success") }, { autoDismiss: true })
      } else {
        showDataFeedback({ type: "error", text: res.error || "Erro ao exportar CSV." })
      }
    })
  }

  const handleImportJson = () => {
    if (!jsonContent) return
    clearDataFeedback()
    startDataTransition(async () => {
      const res = await importUserBackup(jsonContent)
      if (res.success && res.summary) {
        setJsonModalOpen(false)
        setJsonContent(null)
        showDataFeedback(
          {
            type: "success",
            text: `Importados ${res.summary.importedGames} xogos e ${res.summary.importedPlaythroughs} partidas.`,
          },
          { autoDismiss: true }
        )
        router.refresh()
      } else {
        showDataFeedback({ type: "error", text: res.error || "Erro ao importar." })
      }
    })
  }

  const handlePwaInstall = async () => {
    const outcome = await triggerInstall()
    const key = getInstallOutcomeMessageKey(outcome)
    if (key) setPwaFeedback(t(key))
  }

  const handleClearOfflineCache = async () => {
    await clearOfflineCache()
    setCacheUsageLabel(null)
    setPwaFeedback(t("pwa_cache_cleared"))
  }

  const handleEnablePush = async () => {
    setPushFeedback(null)
    const ok = await enablePushNotifications()
    if (!ok && notificationPermission === "denied") {
      setPushFeedback(t("pwa_notifications_blocked"))
    }
  }

  const handleDisablePush = async () => {
    setPushFeedback(null)
    await disablePushNotifications()
  }

  const handleTestPush = async () => {
    setPushFeedback(null)
    const outcome = await sendTestNotification()
    if (outcome === "sent") setPushFeedback(t("pwa_notifications_test_sent"))
    else if (outcome === "local" || outcome === "unconfigured") {
      setPushFeedback(t("pwa_notifications_test_local"))
    } else if (outcome === "denied") {
      setPushFeedback(t("pwa_notifications_blocked"))
    }
  }

  const handleSaveDefaultLibraryView = () => {
    clearLibraryViewNotice()
    startLibraryViewTransition(async () => {
      const res = await saveDefaultLibraryView(draftLibraryView)
      if (res.success && res.data) {
        setDraftLibraryView(res.data)
        setSavedLibraryView(res.data)
        showLibraryViewNotice(
          { type: "success", text: t("settings_default_library_view_saved") },
          { autoDismiss: true }
        )
        router.refresh()
      } else {
        showLibraryViewNotice({
          type: "error",
          text: res.error || t("settings_default_library_view_error"),
        })
      }
    })
  }

  const handleSignOut = async () => {
    await clearUserCache().catch(() => {})
    await signOut({ callbackUrl: "/login" })
  }

  return (
    <PageContainer innerClassName="max-w-2xl">
      <header>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          {t("settings")}
        </h1>
      </header>

      {/* 1. Profile (at the very top) */}
      <section>
        <SectionHeader>{t("settings_profile")}</SectionHeader>
        <div className="rounded-2xl bg-surface border border-separator p-4 flex flex-col gap-4">
          <div className="flex items-center gap-4">
            <Avatar name={effectiveName} src={avatarUrl} size={56} />
            <div className="flex items-center gap-2 flex-wrap">
              <FileInput
                accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                buttonLabel={t("settings_avatar_change")}
                disabled={isProfilePending}
                onChange={(e) => {
                  handleAvatarFile(e.target.files?.[0])
                  e.target.value = ""
                }}
              />
              {avatarUrl && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={isProfilePending}
                  onClick={handleRemoveAvatar}
                >
                  {t("settings_avatar_remove")}
                </Button>
              )}
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="flex items-end gap-2">
            <Input
              label={t("settings_display_name")}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={t("settings_display_name_placeholder")}
              maxLength={50}
              disabled={isProfilePending}
            />
            <Button
              type="submit"
              size="sm"
              disabled={isProfilePending || displayName === savedDisplayName}
              className="shrink-0 min-h-[42px]"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>{t("save")}</span>
            </Button>
          </form>

          {profileNotice && (
            <AlertBanner tone={profileNotice.type === "error" ? "error" : "success"}>
              {profileNotice.text}
            </AlertBanner>
          )}
        </div>
      </section>

      {/* 2. Account */}
      <section>
        <SectionHeader>{t("settings_account")}</SectionHeader>
        <InsetList>
          <SettingsAccountSection
            initialUsername={initialProfile.username}
            initialEmail={initialProfile.email}
          />
        </InsetList>
      </section>

      {/* 3. Preferences */}
      <section>
        <SectionHeader>{t("settings_preferences")}</SectionHeader>
        <InsetList>
          <InsetRow
            icon={<Globe className="w-4 h-4" aria-hidden="true" />}
            label={t("settings_language")}
            value={
              <div className="flex justify-end">
                <SegmentedControl
                  size="sm"
                  ariaLabel={t("settings_language")}
                  value={language}
                  onChange={(lang) => setLanguage(lang)}
                  options={[
                    { value: "gl", label: "Galego" },
                    { value: "pt", label: "Português" },
                  ]}
                />
              </div>
            }
          />

          <InsetExpandableRow
            icon={<Smartphone className="w-4 h-4" aria-hidden="true" />}
            title={t("settings_pwa_install")}
            summary={isStandalone ? t("settings_pwa_installed") : undefined}
          >
            <div className="flex flex-col gap-3 pt-1">
              {isStandalone ? (
                <p className="text-xs text-[#6ce58b]">{t("pwa_installed_badge")}</p>
              ) : canInstallPrompt ? (
                <Button type="button" size="sm" disabled={isInstalling} onClick={handlePwaInstall}>
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>{isInstalling ? t("pwa_installing") : t("pwa_install_btn")}</span>
                </Button>
              ) : isIOSInstallable ? (
                <IosInstallSteps />
              ) : (
                <p className="text-xs text-muted">{t("pwa_browser_menu_hint")}</p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/[0.06]">
                <div className="flex flex-wrap items-center gap-2">
                  {cacheUsageLabel && (
                    <span className="text-[11px] text-muted font-mono">
                      {t("pwa_cache_usage").replace("{size}", cacheUsageLabel)}
                    </span>
                  )}
                  {isPersistentStorage && (
                    <span className="text-[11px] text-[#6ce58b]">
                      · {t("pwa_persistent_storage_on")}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 ml-auto">
                  <Button
                    type="button"
                    size="sm"
                    variant="glass"
                    onClick={() => window.location.reload()}
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t("pwa_reload_page")}</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="glass"
                    onClick={handleClearOfflineCache}
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t("pwa_cache_clear_btn")}</span>
                  </Button>
                </div>
              </div>
              {pwaFeedback && <p className="text-xs text-primary-text">{pwaFeedback}</p>}
            </div>
          </InsetExpandableRow>

          <InsetExpandableRow
            icon={<Bell className="w-4 h-4" aria-hidden="true" />}
            title={t("pwa_notifications_title")}
            summary={
              notificationPermission === "granted" && isPushSubscribed
                ? t("pwa_notifications_active")
                : undefined
            }
          >
            <div className="flex flex-col gap-3 pt-1">
              {!isPushSupported ? (
                <p className="text-xs text-muted">
                  {isIOSInstallable
                    ? t("pwa_notifications_ios_hint")
                    : t("pwa_notifications_unsupported")}
                </p>
              ) : notificationPermission === "denied" ? (
                <p className="text-xs text-[#ff7d75]">{t("pwa_notifications_blocked")}</p>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  {notificationPermission === "granted" ? (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="glass"
                        disabled={isPushBusy}
                        onClick={handleTestPush}
                      >
                        <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t("pwa_notifications_test")}</span>
                      </Button>
                      {isPushSubscribed && (
                        <Button
                          type="button"
                          size="sm"
                          variant="glass"
                          disabled={isPushBusy}
                          onClick={handleDisablePush}
                        >
                          <span>{t("pwa_notifications_disable")}</span>
                        </Button>
                      )}
                    </>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      disabled={isPushBusy}
                      onClick={handleEnablePush}
                    >
                      <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t("pwa_notifications_enable")}</span>
                    </Button>
                  )}
                </div>
              )}
              {pushFeedback && <p className="text-xs text-primary-text">{pushFeedback}</p>}
            </div>
          </InsetExpandableRow>
        </InsetList>
      </section>

      {/* 4. Default Library View */}
      <section>
        <SectionHeader>{t("settings_default_library_view")}</SectionHeader>
        <div className="rounded-2xl bg-surface border border-separator p-4 flex flex-col gap-3.5">
          <p className="text-xs text-muted leading-relaxed">
            {t("settings_default_library_view_desc")}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <LibraryFilterControls
              value={draftLibraryView}
              onChange={(patch) => setDraftLibraryView((prev) => ({ ...prev, ...patch }))}
              options={libraryFilterOptions}
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-separator">
            {!areLibraryViewsEqual(draftLibraryView, DEFAULT_LIBRARY_VIEW) && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={isLibraryViewPending}
                onClick={() => setDraftLibraryView(DEFAULT_LIBRARY_VIEW)}
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t("settings_default_library_view_reset")}</span>
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              disabled={
                isLibraryViewPending || areLibraryViewsEqual(draftLibraryView, savedLibraryView)
              }
              onClick={handleSaveDefaultLibraryView}
            >
              {isLibraryViewPending ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{t("save")}</span>
            </Button>
          </div>

          {libraryViewNotice && (
            <AlertBanner tone={libraryViewNotice.type === "error" ? "error" : "success"}>
              {libraryViewNotice.text}
            </AlertBanner>
          )}
        </div>
      </section>

      {/* 5. Custom Types (single reusable TagManagerSection for all 3) */}
      <section>
        <SectionHeader>{t("settings_custom_types")}</SectionHeader>
        <InsetList>
          <TagManagerSection
            title={t("settings_platforms")}
            placeholder={t("platform_name_placeholder")}
            items={initialPlatforms}
            onAdd={addCustomPlatform}
            onDelete={deleteCustomPlatform}
          />
          <TagManagerSection
            title={t("stores_title")}
            placeholder={t("store_name_placeholder")}
            items={initialStores}
            onAdd={addStore}
            onDelete={deleteStore}
          />
          <TagManagerSection
            title={t("plans_title")}
            placeholder={t("plan_name_placeholder")}
            items={initialPlans}
            onAdd={addPlan}
            onDelete={deletePlan}
          />
        </InsetList>
      </section>

      {/* 5. Data & Backup */}
      <section className="flex flex-col gap-2.5">
        <SectionHeader className="mb-0">{t("settings_data_backup")}</SectionHeader>
        {dataFeedback && (
          <AlertBanner tone={dataFeedback.type === "error" ? "error" : "success"}>
            {dataFeedback.text}
          </AlertBanner>
        )}
        <InsetList>
          <InsetRow
            icon={<Upload className="w-4 h-4" aria-hidden="true" />}
            value={<span className="text-left block font-medium">{t("settings_import_json")}</span>}
            onClick={() => setJsonModalOpen(true)}
          />
          <InsetRow
            icon={<FileText className="w-4 h-4" aria-hidden="true" />}
            value={<span className="text-left block font-medium">{t("settings_import_md")}</span>}
            href="/settings/import"
            transitionTypes={["nav-forward"]}
            className="hidden md:flex"
          />
          <InsetRow
            icon={<Download className="w-4 h-4" aria-hidden="true" />}
            value={<span className="text-left block font-medium">{t("settings_export_json")}</span>}
            onClick={handleExportJson}
          />
          <InsetRow
            icon={<FileSpreadsheet className="w-4 h-4" aria-hidden="true" />}
            value={<span className="text-left block font-medium">{t("settings_export_csv")}</span>}
            onClick={handleExportCsv}
          />
        </InsetList>
      </section>

      {/* 6. Sign Out */}
      <section className="pb-4">
        <InsetList>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 min-h-[48px] text-sm font-semibold text-[#ff7d75] hover:bg-danger/10 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>{t("settings_logout")}</span>
          </button>
        </InsetList>
      </section>

      {/* JSON Backup Import Modal */}
      <Modal
        open={jsonModalOpen}
        onClose={() => {
          setJsonModalOpen(false)
          setJsonContent(null)
        }}
        variant="sheet"
        title={t("settings_import_json")}
      >
        <div className="p-5 flex flex-col gap-4">
          <p className="text-sm text-muted leading-relaxed">{t("settings_import_json_desc")}</p>
          <FileInput
            accept=".json,application/json"
            buttonLabel={t("settings_import_select_files")}
            disabled={isDataPending}
            onChange={async (e) => {
              const file = e.target.files?.[0]
              setJsonContent(file ? await file.text() : null)
            }}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              size="sm"
              disabled={!jsonContent || isDataPending}
              onClick={handleImportJson}
            >
              {isDataPending && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
              <span>{t("settings_import_confirm")}</span>
            </Button>
          </div>
        </div>
      </Modal>
    </PageContainer>
  )
}
