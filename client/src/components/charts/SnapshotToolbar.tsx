import React, { useState, useEffect, useCallback } from 'react';
import { saveChartSnapshot, fetchSnapshotList, fetchSnapshotData } from '../../services/api';
import { hongKongDateString } from '@shared/date';
import { DerivativeProduct } from '@shared/types';
import { ChartSnapshotPayload } from '@shared/snapshot';

interface SnapshotToolbarProps {
  chartType: string;
  underlying: string | null;
  osPctMin: number;
  osPctMax: number;
  currentData: any[];
  currentProducts: DerivativeProduct[];
  onSnapshotLoaded: (snapshot: ChartSnapshotPayload | null) => void; // null = 实时数据
  allowSave?: boolean;
}

interface SnapshotMeta {
  filename: string;
  timestamp: string;
  label: string;
  detailsStatus?: string;
}

/**
 * 快照工具栏 — 截取快照 + 快照下拉选择器
 */
const SnapshotToolbar: React.FC<SnapshotToolbarProps> = ({
  chartType,
  underlying,
  osPctMin,
  osPctMax,
  currentData,
  currentProducts,
  onSnapshotLoaded,
  allowSave = true,
}) => {
  const [snapshots, setSnapshots] = useState<SnapshotMeta[]>([]);
  const [selected, setSelected] = useState<string>('live');
  const [saving, setSaving] = useState(false);

  // 加载快照列表
  const loadSnapshots = useCallback(async () => {
    if (!underlying) { setSnapshots([]); return; }
    try {
      const res = await fetchSnapshotList(chartType, underlying);
      setSnapshots(res.snapshots);
    } catch { setSnapshots([]); }
  }, [chartType, underlying]);

  useEffect(() => {
    loadSnapshots();
    setSelected('live');
    onSnapshotLoaded(null);
  }, [underlying, chartType]);

  // 截取快照（每日唯一，当天覆盖）
  const handleSave = useCallback(async () => {
    if (!underlying || currentData.length === 0) return;
    setSaving(true);
    try {
      const today = hongKongDateString();
      await saveChartSnapshot({
        chartType,
        underlying,
        timestamp: today,
        osPctMin,
        osPctMax,
        data: currentData,
        products: currentProducts,
      });
      await loadSnapshots();
    } catch (err) {
      console.error('Save snapshot error:', err);
    } finally {
      setSaving(false);
    }
  }, [chartType, underlying, osPctMin, osPctMax, currentData, currentProducts, loadSnapshots]);

  // 选择快照或实时数据
  const handleSelect = useCallback(async (value: string) => {
    setSelected(value);
    if (value === 'live') {
      onSnapshotLoaded(null);
      return;
    }
    try {
      const snap = await fetchSnapshotData<ChartSnapshotPayload>(value);
      onSnapshotLoaded(snap);
    } catch (err) {
      console.error('Load snapshot error:', err);
      onSnapshotLoaded(null);
      setSelected('live');
    }
  }, [onSnapshotLoaded]);

  return (
    <div className="flex items-center gap-2 mb-2">
      {allowSave && (
        <button
          onClick={handleSave}
          disabled={saving || !underlying || currentData.length === 0}
          className="flex items-center gap-1 px-2 py-1 text-xs bg-slate-600 hover:bg-slate-500 text-slate-200 rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {saving ? '保存中...' : '📷 截取快照'}
        </button>
      )}

      <select
        value={selected}
        onChange={e => handleSelect(e.target.value)}
        className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-xs text-slate-200 max-w-[200px]"
      >
        <option value="live">实时数据</option>
        {snapshots.map(s => (
          <option key={s.filename} value={s.filename}>{s.label}{s.detailsStatus === 'missing' ? ' · 缓存缺失' : s.detailsStatus === 'legacy' ? ' · 待修复' : s.detailsStatus === 'mismatch' ? ' · 统计不一致' : s.detailsStatus === 'unavailable' ? ' · 归档不可用' : ''}</option>
        ))}
      </select>

      {selected !== 'live' && (
        <span className="text-xs text-amber-300 bg-amber-900/40 px-2 py-0.5 rounded">
          快照模式
        </span>
      )}
    </div>
  );
};

export default SnapshotToolbar;
