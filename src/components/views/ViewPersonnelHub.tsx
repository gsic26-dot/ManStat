'use client';

/**
 * ============================================================================
 * ManStat: ViewPersonnelHub (ศูนย์งานทะเบียนประวัติบุคลากร)
 * ============================================================================
 * - Segmented Tab Switcher for Category 3 Registries:
 *   1. ทะเบียนประวัติฯ (Staff Directory)
 *   2. ทะเบียนวิทยฐานะ (Academic Standings)
 *   3. ทะเบียนใบอนุญาตฯ (Professional Licenses)
 *   4. ทะเบียนวุฒิลูกเสือ (Scout Qualifications)
 * - Equal width buttons, clean abbreviations, ellipsis truncate
 * - Zero emojis, pure Lucide SVG icons with strict 8px gap.
 * ============================================================================
 */

import React, { useState, useEffect } from 'react';
import { User, GraduationCap, BadgeCheck, Award } from 'lucide-react';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { ViewStaffDirectory } from './ViewStaffDirectory';
import { ViewRegStanding } from './ViewRegStanding';
import { ViewRegLicense } from './ViewRegLicense';
import { ViewRegScout } from './ViewRegScout';

export type PersonnelTab = 'directory' | 'standing' | 'license' | 'scout';

export interface ViewPersonnelHubProps {
  initialTab?: PersonnelTab;
  onTabChange?: (tab: PersonnelTab) => void;
}

export const ViewPersonnelHub: React.FC<ViewPersonnelHubProps> = ({
  initialTab = 'directory',
  onTabChange,
}) => {
  const [activeTab, setActiveTab] = useState<PersonnelTab>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const handleSelectTab = (tab: PersonnelTab) => {
    setActiveTab(tab);
    onTabChange?.(tab);
  };

  return (
    <div className="space-y-5">
      {/* Top Segmented Tab Switcher (Material 3 Floating Pill Bar) */}
      <SegmentedTabs
        ariaLabel="ศูนย์งานทะเบียนประวัติบุคลากร"
        activeId={activeTab}
        onChange={handleSelectTab}
        columnsClassName="grid-cols-2 lg:grid-cols-4"
        items={[
          { id: 'directory', label: 'ทะเบียนประวัติฯ', title: 'ทะเบียนประวัติบุคลากร', icon: User },
          { id: 'standing', label: 'ทะเบียนวิทยฐานะ', title: 'ทะเบียนวิทยฐานะ', icon: GraduationCap },
          { id: 'license', label: 'ทะเบียนใบอนุญาตฯ', title: 'ทะเบียนใบอนุญาตประกอบวิชาชีพ', icon: BadgeCheck },
          { id: 'scout', label: 'ทะเบียนวุฒิลูกเสือ', title: 'ทะเบียนวุฒิลูกเสือ', icon: Award },
        ]}
      />

      {/* Tab Contents */}
      {activeTab === 'directory' && <ViewStaffDirectory />}
      {activeTab === 'standing' && <ViewRegStanding />}
      {activeTab === 'license' && <ViewRegLicense />}
      {activeTab === 'scout' && <ViewRegScout />}
    </div>
  );
};
