import React from 'react';
import Svg, { Circle, Line, Path, Polyline, Rect } from 'react-native-svg';

export type IconName =
  | 'home'
  | 'search'
  | 'inbox'
  | 'users'
  | 'user'
  | 'bell'
  | 'settings'
  | 'arrow-left'
  | 'arrow-right'
  | 'chevron-right'
  | 'chevron-down'
  | 'plus'
  | 'x'
  | 'check'
  | 'check-circle'
  | 'x-circle'
  | 'edit'
  | 'log-out'
  | 'star'
  | 'send'
  | 'clock'
  | 'shield'
  | 'filter'
  | 'trash'
  | 'alert-circle'
  | 'info'
  | 'refresh'
  | 'sparkles'
  | 'book'
  | 'award'
  | 'sun'
  | 'moon'
  | 'monitor'
  | 'lock'
  | 'mail'
  | 'eye'
  | 'eye-off'
  | 'external'
  | 'copy'
  | 'phone'
  | 'message'
  | 'whatsapp'
  | 'logo'
  | 'map-pin'
  | 'briefcase'
  | 'graduation';

interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  filled?: boolean;
}

export function Icon({
  name,
  size = 22,
  color = '#0F172A',
  strokeWidth = 2,
  filled = false,
}: IconProps) {
  const common = {
    stroke: color,
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none' as const,
  };
  const fillProps = {
    fill: color,
    stroke: 'none' as const,
  };

  const content = (() => {
    switch (name) {
      case 'home':
        return (
          <>
            <Path d="M3 10.5 12 3l9 7.5" {...common} />
            <Path d="M5 9.5V21h14V9.5" {...common} />
            <Path d="M9 21v-6h6v6" {...common} />
          </>
        );
      case 'search':
        return (
          <>
            <Circle cx={11} cy={11} r={7} {...common} />
            <Line x1={16.5} y1={16.5} x2={21} y2={21} {...common} />
          </>
        );
      case 'inbox':
        return (
          <>
            <Polyline points="22 12 16 12 14 15 10 15 8 12 2 12" {...common} />
            <Path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" {...common} />
          </>
        );
      case 'users':
        return (
          <>
            <Path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" {...common} />
            <Circle cx={9} cy={7} r={4} {...common} />
            <Path d="M23 21v-2a4 4 0 0 0-3-3.87" {...common} />
            <Path d="M16 3.13a4 4 0 0 1 0 7.75" {...common} />
          </>
        );
      case 'user':
        return (
          <>
            <Path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" {...common} />
            <Circle cx={12} cy={7} r={4} {...common} />
          </>
        );
      case 'bell':
        return (
          <>
            <Path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" {...common} />
            <Path d="M13.73 21a2 2 0 0 1-3.46 0" {...common} />
          </>
        );
      case 'settings':
        return (
          <>
            <Circle cx={12} cy={12} r={3} {...common} />
            <Path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" {...common} />
          </>
        );
      case 'arrow-left':
        return (
          <>
            <Line x1={19} y1={12} x2={5} y2={12} {...common} />
            <Polyline points="12 19 5 12 12 5" {...common} />
          </>
        );
      case 'arrow-right':
        return (
          <>
            <Line x1={5} y1={12} x2={19} y2={12} {...common} />
            <Polyline points="12 5 19 12 12 19" {...common} />
          </>
        );
      case 'chevron-right':
        return <Polyline points="9 18 15 12 9 6" {...common} />;
      case 'chevron-down':
        return <Polyline points="6 9 12 15 18 9" {...common} />;
      case 'plus':
        return (
          <>
            <Line x1={12} y1={5} x2={12} y2={19} {...common} />
            <Line x1={5} y1={12} x2={19} y2={12} {...common} />
          </>
        );
      case 'x':
        return (
          <>
            <Line x1={18} y1={6} x2={6} y2={18} {...common} />
            <Line x1={6} y1={6} x2={18} y2={18} {...common} />
          </>
        );
      case 'check':
        return <Polyline points="20 6 9 17 4 12" {...common} />;
      case 'check-circle':
        return (
          <>
            <Path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" {...common} />
            <Polyline points="22 4 12 14.01 9 11.01" {...common} />
          </>
        );
      case 'x-circle':
        return (
          <>
            <Circle cx={12} cy={12} r={10} {...common} />
            <Line x1={15} y1={9} x2={9} y2={15} {...common} />
            <Line x1={9} y1={9} x2={15} y2={15} {...common} />
          </>
        );
      case 'edit':
        return (
          <>
            <Path d="M12 20h9" {...common} />
            <Path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z" {...common} />
          </>
        );
      case 'log-out':
        return (
          <>
            <Path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" {...common} />
            <Polyline points="16 17 21 12 16 7" {...common} />
            <Line x1={21} y1={12} x2={9} y2={12} {...common} />
          </>
        );
      case 'star':
        return (
          <Path
            d="M12 2.5l2.94 5.96 6.56.95-4.75 4.63 1.12 6.54L12 17.5l-5.87 3.08 1.12-6.54L2.5 9.41l6.56-.95L12 2.5z"
            {...(filled ? fillProps : common)}
          />
        );
      case 'send':
        return (
          <>
            <Line x1={22} y1={2} x2={11} y2={13} {...common} />
            <Path d="M22 2 15 22l-4-9-9-4 20-7z" {...common} />
          </>
        );
      case 'clock':
        return (
          <>
            <Circle cx={12} cy={12} r={10} {...common} />
            <Polyline points="12 6 12 12 16 14" {...common} />
          </>
        );
      case 'shield':
        return <Path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" {...common} />;
      case 'filter':
        return <PolygonFallback color={color} strokeWidth={strokeWidth} />;
      case 'trash':
        return (
          <>
            <Polyline points="3 6 5 6 21 6" {...common} />
            <Path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" {...common} />
            <Path d="M10 11v6M14 11v6" {...common} />
            <Path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" {...common} />
          </>
        );
      case 'alert-circle':
        return (
          <>
            <Circle cx={12} cy={12} r={10} {...common} />
            <Line x1={12} y1={8} x2={12} y2={12} {...common} />
            <Line x1={12} y1={16} x2={12.01} y2={16} {...common} />
          </>
        );
      case 'info':
        return (
          <>
            <Circle cx={12} cy={12} r={10} {...common} />
            <Line x1={12} y1={16} x2={12} y2={12} {...common} />
            <Line x1={12} y1={8} x2={12.01} y2={8} {...common} />
          </>
        );
      case 'refresh':
        return (
          <>
            <Polyline points="23 4 23 10 17 10" {...common} />
            <Path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" {...common} />
          </>
        );
      case 'sparkles':
        return (
          <>
            <Path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6L12 3z" {...common} />
            <Path d="M19 14l.8 2.2L22 17l-2.2.8L19 20l-.8-2.2L16 17l2.2-.8L19 14z" {...common} />
            <Path d="M5 15l.6 1.6L7 17l-1.4.4L5 19l-.6-1.6L3 17l1.4-.4L5 15z" {...common} />
          </>
        );
      case 'book':
        return (
          <>
            <Path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" {...common} />
            <Path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" {...common} />
          </>
        );
      case 'award':
        return (
          <>
            <Circle cx={12} cy={8} r={6} {...common} />
            <Polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88" {...common} />
          </>
        );
      case 'sun':
        return (
          <>
            <Circle cx={12} cy={12} r={4} {...common} />
            <Path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" {...common} />
          </>
        );
      case 'moon':
        return <Path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" {...common} />;
      case 'monitor':
        return (
          <>
            <Rect x={2} y={3} width={20} height={14} rx={2} ry={2} {...common} />
            <Line x1={8} y1={21} x2={16} y2={21} {...common} />
            <Line x1={12} y1={17} x2={12} y2={21} {...common} />
          </>
        );
      case 'lock':
        return (
          <>
            <Rect x={3} y={11} width={18} height={11} rx={2} ry={2} {...common} />
            <Path d="M7 11V7a5 5 0 0 1 10 0v4" {...common} />
          </>
        );
      case 'mail':
        return (
          <>
            <Path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" {...common} />
            <Polyline points="22,6 12,13 2,6" {...common} />
          </>
        );
      case 'eye':
        return (
          <>
            <Path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" {...common} />
            <Circle cx={12} cy={12} r={3} {...common} />
          </>
        );
      case 'eye-off':
        return (
          <>
            <Path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" {...common} />
            <Path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" {...common} />
            <Path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" {...common} />
            <Line x1={1} y1={1} x2={23} y2={23} {...common} />
          </>
        );
      case 'external':
        return (
          <>
            <Path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" {...common} />
            <Polyline points="15 3 21 3 21 9" {...common} />
            <Line x1={10} y1={14} x2={21} y2={3} {...common} />
          </>
        );
      case 'copy':
        return (
          <>
            <Rect x={9} y={9} width={13} height={13} rx={2} ry={2} {...common} />
            <Path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" {...common} />
          </>
        );
      case 'phone':
        return (
          <Path
            d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"
            {...common}
          />
        );
      case 'message':
        return (
          <Path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" {...common} />
        );
      case 'whatsapp':
        return (
          <Path
            d="M20.52 3.48A11.94 11.94 0 0 0 12.05 0C5.46 0 .1 5.36.1 11.95c0 2.1.55 4.15 1.6 5.96L0 24l6.25-1.64a11.9 11.9 0 0 0 5.8 1.48h.01c6.59 0 11.95-5.36 11.95-11.95 0-3.19-1.24-6.19-3.49-8.41zM12.06 21.8a9.9 9.9 0 0 1-5.04-1.38l-.36-.21-3.71.97.99-3.62-.24-.37a9.86 9.86 0 0 1-1.51-5.26C2.19 6.46 6.62 2.03 12.06 2.03c2.64 0 5.12 1.03 6.99 2.9a9.82 9.82 0 0 1 2.9 7c0 5.44-4.43 9.87-9.89 9.87zm5.42-7.39c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.87 1.22 3.07.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.42.25-.7.25-1.29.17-1.42-.07-.13-.27-.2-.57-.35z"
            {...fillProps}
          />
        );
      case 'logo':
        return (
          <>
            <Path d="M4 7h9a4 4 0 0 1 0 8H8" {...common} />
            <Path d="M4 7v10" {...common} />
            <Path d="M20 17h-9a4 4 0 0 1 0-8h5" {...common} />
            <Path d="M20 17V7" {...common} />
          </>
        );
      case 'map-pin':
        return (
          <>
            <Path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" {...common} />
            <Circle cx={12} cy={10} r={3} {...common} />
          </>
        );
      case 'briefcase':
        return (
          <>
            <Rect x={2} y={7} width={20} height={14} rx={2} ry={2} {...common} />
            <Path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" {...common} />
          </>
        );
      case 'graduation':
        return (
          <>
            <Path d="M22 10 12 5 2 10l10 5 10-5z" {...common} />
            <Path d="M6 12v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5" {...common} />
          </>
        );
      default:
        return <Circle cx={12} cy={12} r={9} {...common} />;
    }
  })();

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {content}
    </Svg>
  );
}

function PolygonFallback({ color, strokeWidth }: { color: string; strokeWidth: number }) {
  return <Path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z" stroke={color} strokeWidth={strokeWidth} fill="none" strokeLinecap="round" strokeLinejoin="round" />;
}
