'use client'

import { AppShell } from '@/components/app/AppShell'
import { PraguriPretSection, PretStandardSection } from '@/components/setari/SetariFerma'
import { ScreenBody, ScreenHeader } from '@/components/setari/SetariUi'

export default function SettingsPretStandardPage() {
  return (
    <AppShell header={<ScreenHeader title="Prețul standard" backHref="/settings" />}>
      <ScreenBody>
        <div className="space-y-8">
          <PretStandardSection />
          <PraguriPretSection />
        </div>
      </ScreenBody>
    </AppShell>
  )
}
