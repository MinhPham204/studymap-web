import { MarkerType } from '@xyflow/react';
import type { CSSProperties } from 'react';

export type NodeStylePreset = {
  id: string;
  name: string;
  description: string;
  previewLabel: string;
  style: CSSProperties;
};

export type EdgeStylePreset = {
  id: string;
  name: string;
  description: string;
  type: 'default' | 'straight' | 'step' | 'smoothstep';
  animated?: boolean;
  style: CSSProperties;
  markerEnd?: {
    type: MarkerType;
    width?: number;
    height?: number;
    color?: string;
  };
};

export const NODE_STYLE_PRESETS: NodeStylePreset[] = [
  {
    id: 'roadmap',
    name: 'Roadmap.sh',
    description: 'Bold amber card with dark border and shadow.',
    previewLabel: 'Roadmap',
    style: {
      backgroundColor: '#fde68a',
      borderColor: '#0f172a',
      color: '#0f172a',
      borderWidth: 2,
      borderStyle: 'solid',
      borderRadius: 10,
      boxShadow: '4px 4px 0 rgba(15, 23, 42, 0.16)',
      fontWeight: 700,
      letterSpacing: '-0.01em',
      padding: '8px 12px',
      fontSize: 14,
      lineHeight: 1.2,
    },
  },
  {
    id: 'soft',
    name: 'Soft Card',
    description: 'Clean white panel with subtle blue accent.',
    previewLabel: 'Soft',
    style: {
      backgroundColor: '#ffffff',
      borderColor: '#93c5fd',
      color: '#1e293b',
      borderWidth: 1.5,
      borderStyle: 'solid',
      borderRadius: 14,
      boxShadow: '0 10px 24px rgba(37, 99, 235, 0.12)',
      fontWeight: 700,
      padding: '10px 14px',
      fontSize: 14,
      lineHeight: 1.25,
    },
  },
  {
    id: 'emerald',
    name: 'Emerald',
    description: 'Fresh green card for structured learning paths.',
    previewLabel: 'Growth',
    style: {
      backgroundColor: '#dcfce7',
      borderColor: '#16a34a',
      color: '#14532d',
      borderWidth: 2,
      borderStyle: 'solid',
      borderRadius: 12,
      boxShadow: '0 8px 18px rgba(22, 163, 74, 0.14)',
      fontWeight: 700,
      padding: '8px 12px',
      fontSize: 14,
      lineHeight: 1.2,
    },
  },
  {
    id: 'midnight',
    name: 'Midnight',
    description: 'Dark mode card with bright outline.',
    previewLabel: 'Focus',
    style: {
      backgroundColor: '#0f172a',
      borderColor: '#38bdf8',
      color: '#f8fafc',
      borderWidth: 2,
      borderStyle: 'solid',
      borderRadius: 12,
      boxShadow: '0 12px 24px rgba(15, 23, 42, 0.35)',
      fontWeight: 700,
      padding: '8px 12px',
      fontSize: 14,
      lineHeight: 1.2,
    },
  },
];

export const EDGE_STYLE_PRESETS: EdgeStylePreset[] = [
  {
    id: 'roadmap',
    name: 'Roadmap',
    description: 'Strong straight connectors like roadmap diagrams.',
    type: 'straight',
    style: {
      stroke: '#0f172a',
      strokeWidth: 2.4,
    },
    markerEnd: {
      type: MarkerType.ArrowClosed,
      width: 18,
      height: 18,
      color: '#0f172a',
    },
  },
  {
    id: 'smooth',
    name: 'Smooth',
    description: 'Rounded flow connectors for a softer layout.',
    type: 'smoothstep',
    style: {
      stroke: '#0284c7',
      strokeWidth: 2.5,
    },
    markerEnd: {
      type: MarkerType.Arrow,
      width: 18,
      height: 18,
      color: '#0284c7',
    },
  },
  {
    id: 'dashed',
    name: 'Dashed',
    description: 'Guideline style for optional or secondary links.',
    type: 'step',
    style: {
      stroke: '#6b7385',
      strokeWidth: 2,
      strokeDasharray: 6,
    },
    markerEnd: {
      type: MarkerType.Arrow,
      width: 16,
      height: 16,
      color: '#6b7385',
    },
  },
  {
    id: 'minimal',
    name: 'Minimal',
    description: 'Light neutral edge for calm, compact roadmaps.',
    type: 'default',
    style: {
      stroke: '#94a3b8',
      strokeWidth: 1.8,
    },
  },
];
