import { AlertTriangle, Construction, Droplets, LightbulbOff } from 'lucide-react';
import { HazardCategory } from '../data/demoHazards';

interface HazardIconProps {
  category: HazardCategory;
  size?: number;
}

export function HazardIcon({ category, size = 16 }: HazardIconProps) {
  switch (category) {
    case 'Pothole':
      return <AlertTriangle size={size} aria-hidden="true" />;
    case 'Flooding':
      return <Droplets size={size} aria-hidden="true" />;
    case 'Obstruction':
      return <Construction size={size} aria-hidden="true" />;
    case 'Poor Lighting':
      return <LightbulbOff size={size} aria-hidden="true" />;
  }
}

export function getHazardPinSvg(category: HazardCategory): string {
  // Single-stroke 14px Lucide-style paths so map pins are legible without relying on color alone.
  switch (category) {
    case 'Pothole':
      return '<path d="M12 9v4m0 4h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/>';
    case 'Flooding':
      return '<path d="M12 2.69 5.66 9.03a7 7 0 1 0 12.68 0Z"/>';
    case 'Obstruction':
      return '<rect x="3" y="8" width="18" height="8" rx="2"/><path d="M7 16v5m10-5v5M9 8l6 8M15 8l-6 8"/>';
    case 'Poor Lighting':
      return '<path d="M9 18h6m-5 4h4M12 2a7 7 0 0 0-4 12.74V17h8v-2.26A7 7 0 0 0 12 2Z"/>';
  }
}
