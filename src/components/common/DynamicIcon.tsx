import React, { useState, useEffect } from 'react';
import {
  Palette,
  Zap,
  LayoutGrid,
  Swords,
  Code2,
  Trophy,
  Gamepad2,
  Calendar,
  Wrench,
  Globe,
  Sparkles,
  ExternalLink,
  Home,
  Briefcase,
  Layers,
  User,
  BookOpen,
  FileText,
  Mail,
  Brush,
  PenTool,
  Compass,
  Cpu,
  Monitor,
  Smartphone,
  Camera,
  Video,
  Music,
  Printer,
  Package,
  Rocket,
  Star,
  Heart,
  Shield,
  Terminal,
  Database,
  Layout,
  Wand2,
  Sliders,
  Scissors,
  Crop,
  Eye,
  Search,
  MessageSquare,
  Clock,
  Award,
  Flame,
  Puzzle,
  Target,
  Headphones,
  Folder,
  Image as ImageIcon,
  Shapes,
  Type,
  Box,
  Compass as ExploreIcon,
  type LucideIcon,
} from 'lucide-react';

export const BUILTIN_ICON_ITEMS: Array<{ key: string; label: string; Icon: LucideIcon; tags: string }> = [
  { key: 'palette', label: 'Palette', Icon: Palette, tags: 'design color art brand' },
  { key: 'pen-tool', label: 'Pen Tool', Icon: PenTool, tags: 'vector illustrator logo draw' },
  { key: 'brush', label: 'Brush', Icon: Brush, tags: 'paint art creative' },
  { key: 'layers', label: 'Layers', Icon: Layers, tags: 'packaging print stack ui' },
  { key: 'layout', label: 'Layout', Icon: Layout, tags: 'ui ux web wireframe' },
  { key: 'grid', label: 'Grid', Icon: LayoutGrid, tags: 'system layout tiles' },
  { key: 'shapes', label: 'Shapes', Icon: Shapes, tags: 'geometry brand icon' },
  { key: 'type', label: 'Typography', Icon: Type, tags: 'font text editorial' },
  { key: 'crop', label: 'Crop', Icon: Crop, tags: 'photo ratio frame' },
  { key: 'scissors', label: 'Scissors', Icon: Scissors, tags: 'dieline cut print' },
  { key: 'image', label: 'Image', Icon: ImageIcon, tags: 'photo media gallery' },
  { key: 'sparkles', label: 'Sparkles', Icon: Sparkles, tags: 'ai magic special creative' },
  { key: 'wand', label: 'Magic Wand', Icon: Wand2, tags: 'retouch edit effects' },
  { key: 'gamepad', label: 'Gamepad', Icon: Gamepad2, tags: 'arcade game play console' },
  { key: 'swords', label: 'Arcade Battle', Icon: Swords, tags: 'game challenge duel' },
  { key: 'trophy', label: 'Trophy', Icon: Trophy, tags: 'win score reward' },
  { key: 'puzzle', label: 'Puzzle', Icon: Puzzle, tags: 'game logic problem' },
  { key: 'target', label: 'Target', Icon: Target, tags: 'aim focus goal' },
  { key: 'flame', label: 'Flame', Icon: Flame, tags: 'hot streak trend' },
  { key: 'zap', label: 'Lightning', Icon: Zap, tags: 'fast speed reaction' },
  { key: 'code', label: 'Code', Icon: Code2, tags: 'dev web html css' },
  { key: 'terminal', label: 'Terminal', Icon: Terminal, tags: 'cli script developer' },
  { key: 'cpu', label: 'Processor', Icon: Cpu, tags: 'tech hardware compute' },
  { key: 'database', label: 'Database', Icon: Database, tags: 'storage data backend' },
  { key: 'wrench', label: 'Wrench', Icon: Wrench, tags: 'tool utility fix' },
  { key: 'sliders', label: 'Sliders', Icon: Sliders, tags: 'settings controls tune' },
  { key: 'monitor', label: 'Monitor', Icon: Monitor, tags: 'desktop web screen' },
  { key: 'smartphone', label: 'Smartphone', Icon: Smartphone, tags: 'mobile app responsive' },
  { key: 'camera', label: 'Camera', Icon: Camera, tags: 'photography shoot' },
  { key: 'video', label: 'Video', Icon: Video, tags: 'motion film reel' },
  { key: 'music', label: 'Music', Icon: Music, tags: 'audio sound' },
  { key: 'headphones', label: 'Headphones', Icon: Headphones, tags: 'audio podcast listen' },
  { key: 'printer', label: 'Printer', Icon: Printer, tags: 'print prepress poster' },
  { key: 'package', label: 'Package', Icon: Package, tags: 'box product dieline' },
  { key: 'box', label: '3D Box', Icon: Box, tags: 'cube 3d object' },
  { key: 'rocket', label: 'Rocket', Icon: Rocket, tags: 'launch startup fast' },
  { key: 'compass', label: 'Compass', Icon: Compass, tags: 'explore guide' },
  { key: 'globe', label: 'Globe', Icon: Globe, tags: 'web internet site' },
  { key: 'external', label: 'External Link', Icon: ExternalLink, tags: 'open tab link' },
  { key: 'home', label: 'Home', Icon: Home, tags: 'nav main page' },
  { key: 'briefcase', label: 'Briefcase', Icon: Briefcase, tags: 'work portfolio client' },
  { key: 'user', label: 'User', Icon: User, tags: 'about profile author' },
  { key: 'book', label: 'Book / Blog', Icon: BookOpen, tags: 'article read journal' },
  { key: 'file', label: 'Document', Icon: FileText, tags: 'resume cv file' },
  { key: 'folder', label: 'Folder', Icon: Folder, tags: 'files library' },
  { key: 'mail', label: 'Mail', Icon: Mail, tags: 'contact email message' },
  { key: 'message', label: 'Chat', Icon: MessageSquare, tags: 'comment discuss' },
  { key: 'calendar', label: 'Calendar', Icon: Calendar, tags: 'date schedule time' },
  { key: 'clock', label: 'Clock', Icon: Clock, tags: 'time timer' },
  { key: 'eye', label: 'Eye', Icon: Eye, tags: 'view preview look' },
  { key: 'search', label: 'Search', Icon: Search, tags: 'find lookup' },
  { key: 'star', label: 'Star', Icon: Star, tags: 'featured favorite' },
  { key: 'heart', label: 'Heart', Icon: Heart, tags: 'like love health' },
  { key: 'award', label: 'Award', Icon: Award, tags: 'badge quality' },
  { key: 'shield', label: 'Shield', Icon: Shield, tags: 'security safe' },
];

const BUILTIN_ICON_MAP: Record<string, LucideIcon> = BUILTIN_ICON_ITEMS.reduce(
  (acc, item) => {
    acc[item.key] = item.Icon;
    return acc;
  },
  { explore: ExploreIcon } as Record<string, LucideIcon>
);

export function resolveIconifySvgUrl(rawRef: string): { url: string; monochrome: boolean } | null {
  const trimmed = (rawRef || '').trim();
  if (!trimmed) return null;

  // Format: iconify:mono:lucide:figma or iconify:color:logos:figma or iconify:lucide:figma
  if (trimmed.startsWith('iconify:')) {
    const parts = trimmed.slice('iconify:'.length).split(':').filter(Boolean);
    if (parts.length === 3 && (parts[0] === 'mono' || parts[0] === 'color')) {
      return {
        url: `https://api.iconify.design/${encodeURIComponent(parts[1])}/${encodeURIComponent(parts[2])}.svg`,
        monochrome: parts[0] === 'mono',
      };
    }
    if (parts.length >= 2) {
      return {
        url: `https://api.iconify.design/${encodeURIComponent(parts[0])}/${encodeURIComponent(parts[1])}.svg`,
        monochrome: true,
      };
    }
  }
  return null;
}

export function isCustomIconRef(val?: string | null): boolean {
  const s = (val || '').trim();
  if (!s) return false;
  return (
    s.startsWith('iconify:') ||
    s.startsWith('https://') ||
    s.startsWith('http://') ||
    s.startsWith('/') ||
    s.startsWith('data:image/')
  );
}

export interface DynamicIconProps {
  icon?: string | null;
  customIconUrl?: string | null;
  fallback?: string;
  alt?: string;
  className?: string;
}

export const DynamicIcon: React.FC<DynamicIconProps> = ({
  icon,
  customIconUrl,
  fallback = 'sparkles',
  alt = '',
  className = 'w-4 h-4',
}) => {
  const primaryRef = (customIconUrl || '').trim() || (isCustomIconRef(icon) ? (icon || '').trim() : '');
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [primaryRef]);

  if (primaryRef && !imgFailed) {
    const iconifyInfo = resolveIconifySvgUrl(primaryRef);
    if (iconifyInfo) {
      if (iconifyInfo.monochrome) {
        return (
          <span
            role={alt ? 'img' : undefined}
            aria-label={alt || undefined}
            aria-hidden={alt ? undefined : true}
            className={`inline-block shrink-0 bg-current ${className}`}
            style={{
              WebkitMaskImage: `url("${iconifyInfo.url}")`,
              maskImage: `url("${iconifyInfo.url}")`,
              WebkitMaskRepeat: 'no-repeat',
              maskRepeat: 'no-repeat',
              WebkitMaskPosition: 'center',
              maskPosition: 'center',
              WebkitMaskSize: 'contain',
              maskSize: 'contain',
            }}
          />
        );
      }
      return (
        <img
          src={iconifyInfo.url}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`${className} object-contain shrink-0`}
        />
      );
    }

    if (
      primaryRef.startsWith('https://') ||
      primaryRef.startsWith('http://') ||
      primaryRef.startsWith('/') ||
      primaryRef.startsWith('data:image/')
    ) {
      return (
        <img
          src={primaryRef}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`${className} object-contain shrink-0`}
        />
      );
    }
  }

  const normalizedKey = (icon || fallback || 'sparkles').trim().toLowerCase();
  const IconComp = BUILTIN_ICON_MAP[normalizedKey] || BUILTIN_ICON_MAP[fallback] || Sparkles;
  return <IconComp className={`${className} shrink-0`} aria-hidden="true" />;
};
