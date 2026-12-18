import React from 'react';
import { AccountType, BankProvider } from '../types/finance';

export interface BankBrandInfo {
  provider: BankProvider;
  label: string;
  shortName: string;
  defaultType: AccountType;
  bgColor: string;
  accentColor: string;
  textColor: string;
  icon: string;
  keywords: string[];
}

export const BANK_CATALOG: BankBrandInfo[] = [
  {
    provider: 'bca',
    label: 'BCA (Bank Central Asia)',
    shortName: 'BCA',
    defaultType: 'bank',
    bgColor: '#00529B',
    accentColor: '#0066C0',
    textColor: '#FFFFFF',
    icon: 'Building2',
    keywords: ['bca', 'central asia', 'tahapan', 'flazz'],
  },
  {
    provider: 'mandiri',
    label: 'Bank Mandiri',
    shortName: 'Mandiri',
    defaultType: 'bank',
    bgColor: '#003D79',
    accentColor: '#FFB81C',
    textColor: '#FFFFFF',
    icon: 'Building2',
    keywords: ['mandiri', 'livin'],
  },
  {
    provider: 'bri',
    label: 'Bank BRI',
    shortName: 'BRI',
    defaultType: 'bank',
    bgColor: '#00529C',
    accentColor: '#F37021',
    textColor: '#FFFFFF',
    icon: 'Building2',
    keywords: ['bri', 'brimo', 'britama', 'simpedes'],
  },
  {
    provider: 'bni',
    label: 'Bank BNI',
    shortName: 'BNI',
    defaultType: 'bank',
    bgColor: '#005E6A',
    accentColor: '#F15A22',
    textColor: '#FFFFFF',
    icon: 'Building2',
    keywords: ['bni', 'wondr', 'taplus'],
  },
  {
    provider: 'bsi',
    label: 'BSI (Bank Syariah Indonesia)',
    shortName: 'BSI',
    defaultType: 'bank',
    bgColor: '#00A39D',
    accentColor: '#F8AD3C',
    textColor: '#FFFFFF',
    icon: 'Building2',
    keywords: ['bsi', 'syariah', 'byond'],
  },
  {
    provider: 'cimb',
    label: 'CIMB Niaga',
    shortName: 'CIMB',
    defaultType: 'bank',
    bgColor: '#790008',
    accentColor: '#ED1C24',
    textColor: '#FFFFFF',
    icon: 'Building2',
    keywords: ['cimb', 'niaga', 'octo'],
  },
  {
    provider: 'btn',
    label: 'Bank BTN',
    shortName: 'BTN',
    defaultType: 'bank',
    bgColor: '#004E98',
    accentColor: '#E31E24',
    textColor: '#FFFFFF',
    icon: 'Building2',
    keywords: ['btn', 'batara', 'bale'],
  },
  {
    provider: 'permata',
    label: 'PermataBank',
    shortName: 'Permata',
    defaultType: 'bank',
    bgColor: '#006A4E',
    accentColor: '#8CC63F',
    textColor: '#FFFFFF',
    icon: 'Building2',
    keywords: ['permata'],
  },
  {
    provider: 'danamon',
    label: 'Bank Danamon',
    shortName: 'Danamon',
    defaultType: 'bank',
    bgColor: '#F58220',
    accentColor: '#006838',
    textColor: '#FFFFFF',
    icon: 'Building2',
    keywords: ['danamon', 'd-bank'],
  },
  {
    provider: 'ocbc',
    label: 'OCBC NISP',
    shortName: 'OCBC',
    defaultType: 'bank',
    bgColor: '#D91A21',
    accentColor: '#FFFFFF',
    textColor: '#FFFFFF',
    icon: 'Building2',
    keywords: ['ocbc', 'nisp', 'nyala'],
  },
  {
    provider: 'jago',
    label: 'Bank Jago',
    shortName: 'Jago',
    defaultType: 'bank',
    bgColor: '#F59E0B',
    accentColor: '#1E1B4B',
    textColor: '#1E1B4B',
    icon: 'Smartphone',
    keywords: ['jago', 'kantong jago'],
  },
  {
    provider: 'seabank',
    label: 'SeaBank',
    shortName: 'SeaBank',
    defaultType: 'bank',
    bgColor: '#FF5722',
    accentColor: '#FF9800',
    textColor: '#FFFFFF',
    icon: 'Smartphone',
    keywords: ['seabank', 'sea bank'],
  },
  {
    provider: 'jenius',
    label: 'Jenius (SMBC Indonesia)',
    shortName: 'Jenius',
    defaultType: 'bank',
    bgColor: '#00A4E4',
    accentColor: '#38BDF8',
    textColor: '#FFFFFF',
    icon: 'Smartphone',
    keywords: ['jenius', 'btpn', 'smbc', 'flexi saver'],
  },
  {
    provider: 'blu',
    label: 'blu by BCA Digital',
    shortName: 'blu',
    defaultType: 'bank',
    bgColor: '#00B5B8',
    accentColor: '#0F172A',
    textColor: '#FFFFFF',
    icon: 'Smartphone',
    keywords: ['blu', 'bca digital'],
  },
  {
    provider: 'gopay',
    label: 'GoPay',
    shortName: 'GoPay',
    defaultType: 'ewallet',
    bgColor: '#00AED6',
    accentColor: '#00AA13',
    textColor: '#FFFFFF',
    icon: 'Smartphone',
    keywords: ['gopay', 'gojek'],
  },
  {
    provider: 'ovo',
    label: 'OVO',
    shortName: 'OVO',
    defaultType: 'ewallet',
    bgColor: '#4C3494',
    accentColor: '#7C3AED',
    textColor: '#FFFFFF',
    icon: 'Smartphone',
    keywords: ['ovo'],
  },
  {
    provider: 'dana',
    label: 'DANA',
    shortName: 'DANA',
    defaultType: 'ewallet',
    bgColor: '#118EEA',
    accentColor: '#38BDF8',
    textColor: '#FFFFFF',
    icon: 'Smartphone',
    keywords: ['dana'],
  },
  {
    provider: 'shopeepay',
    label: 'ShopeePay',
    shortName: 'SPay',
    defaultType: 'ewallet',
    bgColor: '#EE4D2D',
    accentColor: '#FF7337',
    textColor: '#FFFFFF',
    icon: 'Smartphone',
    keywords: ['shopee', 'spay', 'shopeepay'],
  },
  {
    provider: 'linkaja',
    label: 'LinkAja',
    shortName: 'LinkAja',
    defaultType: 'ewallet',
    bgColor: '#E31E24',
    accentColor: '#FFFFFF',
    textColor: '#FFFFFF',
    icon: 'Smartphone',
    keywords: ['linkaja', 'link aja'],
  },
  {
    provider: 'bibit',
    label: 'Bibit (Reksadana & Obligasi)',
    shortName: 'Bibit',
    defaultType: 'investment',
    bgColor: '#00AB6B',
    accentColor: '#10B981',
    textColor: '#FFFFFF',
    icon: 'TrendingUp',
    keywords: ['bibit', 'reksadana'],
  },
  {
    provider: 'ajaib',
    label: 'Ajaib (Saham & Kripto)',
    shortName: 'Ajaib',
    defaultType: 'investment',
    bgColor: '#2563EB',
    accentColor: '#60A5FA',
    textColor: '#FFFFFF',
    icon: 'TrendingUp',
    keywords: ['ajaib'],
  },
  {
    provider: 'stockbit',
    label: 'Stockbit',
    shortName: 'Stockbit',
    defaultType: 'investment',
    bgColor: '#059669',
    accentColor: '#34D399',
    textColor: '#FFFFFF',
    icon: 'TrendingUp',
    keywords: ['stockbit', 'saham'],
  },
  {
    provider: 'cash',
    label: 'Uang Tunai / Cash',
    shortName: 'Tunai',
    defaultType: 'cash',
    bgColor: '#0F766E',
    accentColor: '#14B8A6',
    textColor: '#FFFFFF',
    icon: 'Banknote',
    keywords: ['tunai', 'cash', 'dompet', 'kas'],
  },
  {
    provider: 'other',
    label: 'Bank / Akun Lainnya',
    shortName: 'Akun',
    defaultType: 'bank',
    bgColor: '#334155',
    accentColor: '#64748B',
    textColor: '#FFFFFF',
    icon: 'Building2',
    keywords: [],
  },
];

const BRAND_MAP = new Map<BankProvider, BankBrandInfo>(
  BANK_CATALOG.map((item) => [item.provider, item])
);

export function resolveBankBrand(provider?: string, accountName?: string): BankBrandInfo {
  if (provider && provider !== 'other' && BRAND_MAP.has(provider as BankProvider)) {
    return BRAND_MAP.get(provider as BankProvider)!;
  }

  const normalizedName = (accountName || '').toLowerCase().trim();
  if (normalizedName) {
    for (const brand of BANK_CATALOG) {
      if (brand.provider === 'other') continue;
      if (brand.keywords.some((kw) => normalizedName.includes(kw))) {
        return brand;
      }
    }
  }

  if (provider && BRAND_MAP.has(provider as BankProvider)) {
    return BRAND_MAP.get(provider as BankProvider)!;
  }

  return BRAND_MAP.get('other')!;
}

interface BankLogoProps {
  provider?: BankProvider | string;
  name?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<'xs' | 'sm' | 'md' | 'lg', string> = {
  xs: 'w-5 h-5 rounded-md',
  sm: 'w-8 h-8 rounded-lg',
  md: 'w-10 h-10 rounded-xl',
  lg: 'w-12 h-12 rounded-xl',
};

const renderBrandSvg = (provider: BankProvider, fallbackInitials: string) => {
  switch (provider) {
    case 'bca':
      return (
        <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
          <rect width="40" height="40" rx="8" fill="#00529B" />
          <path d="M7 11.5C11.5 8.5 17 8.5 20 11.5C23 8.5 28.5 8.5 33 11.5" stroke="#60A5FA" strokeWidth="1.8" strokeLinecap="round" fill="none" opacity="0.85" />
          <text x="20" y="25.5" textAnchor="middle" fill="#FFFFFF" fontSize="11.5" fontWeight="900" fontFamily="system-ui, sans-serif" letterSpacing="-0.4">
            BCA
          </text>
          <rect x="11" y="29.5" width="18" height="2" rx="1" fill="#60A5FA" />
        </svg>
      );

    case 'mandiri':
      return (
        <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
          <rect width="40" height="40" rx="8" fill="#003D79" />
          <path d="M5 13C12 9 20 16 35 10" stroke="#FFB81C" strokeWidth="3.2" strokeLinecap="round" fill="none" />
          <path d="M9 17.5C15 15 22 19 33 15.5" stroke="#FCD34D" strokeWidth="1.6" strokeLinecap="round" fill="none" opacity="0.85" />
          <text x="20" y="29.5" textAnchor="middle" fill="#FFFFFF" fontSize="8.2" fontWeight="800" fontFamily="system-ui, sans-serif" letterSpacing="-0.2">
            mandiri
          </text>
        </svg>
      );

    case 'bri':
      return (
        <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
          <rect width="40" height="40" rx="8" fill="#00529C" />
          <rect x="6" y="7" width="28" height="26" rx="5" fill="none" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.3" />
          <text x="20" y="24.5" textAnchor="middle" fill="#FFFFFF" fontSize="12.5" fontWeight="900" fontFamily="system-ui, sans-serif" letterSpacing="0.2">
            BRI
          </text>
          <rect x="10" y="28" width="20" height="2.4" rx="1.2" fill="#F37021" />
        </svg>
      );

    case 'bni':
      return (
        <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
          <rect width="40" height="40" rx="8" fill="#005E6A" />
          <path d="M26 7L34 15H26V7Z" fill="#F15A22" />
          <text x="19" y="25.5" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="900" fontFamily="system-ui, sans-serif">
            BNI
          </text>
          <rect x="9" y="29" width="22" height="2.2" rx="1.1" fill="#F15A22" />
        </svg>
      );

    case 'bsi':
      return (
        <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
          <rect width="40" height="40" rx="8" fill="#00A39D" />
          <polygon points="30,7 31.8,10.6 35.6,11.2 32.8,13.8 33.4,17.5 30,15.7 26.6,17.5 27.2,13.8 24.4,11.2 28.2,10.6" fill="#F8AD3C" />
          <text x="18" y="27.5" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="900" fontFamily="system-ui, sans-serif">
            BSI
          </text>
        </svg>
      );

    case 'cimb':
      return (
        <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
          <rect width="40" height="40" rx="8" fill="#790008" />
          <polygon points="10,10 21,10 17,17 6,17" fill="#ED1C24" />
          <polygon points="23,10 34,10 30,17 19,17" fill="#FFFFFF" opacity="0.9" />
          <text x="20" y="29.5" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="900" fontFamily="system-ui, sans-serif" letterSpacing="0.3">
            CIMB
          </text>
        </svg>
      );

    case 'btn':
      return (
        <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
          <rect width="40" height="40" rx="8" fill="#004E98" />
          <path d="M12 16L20 9L28 16" stroke="#FACC15" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <text x="20" y="28.5" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="900" fontFamily="system-ui, sans-serif">
            BTN
          </text>
          <rect x="11" y="31.5" width="18" height="2" rx="1" fill="#E31E24" />
        </svg>
      );

    case 'permata':
      return (
        <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
          <rect width="40" height="40" rx="8" fill="#006A4E" />
          <polygon points="20,7 30,17 20,27 10,17" fill="#8CC63F" opacity="0.9" />
          <polygon points="20,11 26,17 20,23 14,17" fill="#FFFFFF" />
          <text x="20" y="35" textAnchor="middle" fill="#FFFFFF" fontSize="6.8" fontWeight="800" fontFamily="system-ui, sans-serif">
            PERMATA
          </text>
        </svg>
      );

    case 'danamon':
      return (
        <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
          <rect width="40" height="40" rx="8" fill="#F58220" />
          <rect x="0" y="27" width="40" height="13" fill="#006838" />
          <text x="20" y="21" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="900" fontFamily="system-ui, sans-serif">
            DMN
          </text>
          <text x="20" y="35.5" textAnchor="middle" fill="#FFFFFF" fontSize="6.4" fontWeight="700" fontFamily="system-ui, sans-serif">
            DANAMON
          </text>
        </svg>
      );

    case 'ocbc':
      return (
        <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
          <rect width="40" height="40" rx="8" fill="#D91A21" />
          <circle cx="20" cy="14" r="5" fill="none" stroke="#FFFFFF" strokeWidth="2" />
          <path d="M13 18H27" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
          <text x="20" y="31" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="900" fontFamily="system-ui, sans-serif">
            OCBC
          </text>
        </svg>
      );

    case 'jago':
      return (
        <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
          <rect width="40" height="40" rx="8" fill="#FFB800" />
          <circle cx="30" cy="11" r="4" fill="#9333EA" />
          <text x="19" y="27" textAnchor="middle" fill="#1E1B4B" fontSize="12" fontWeight="900" fontFamily="system-ui, sans-serif" letterSpacing="-0.4">
            Jago
          </text>
        </svg>
      );

    case 'seabank':
      return (
        <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
          <rect width="40" height="40" rx="8" fill="#FF5722" />
          <path d="M8 14C12 10 18 10 21 14C24 18 29 18 32 14" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          <text x="20" y="29.5" textAnchor="middle" fill="#FFFFFF" fontSize="8.8" fontWeight="900" fontFamily="system-ui, sans-serif">
            SeaBank
          </text>
        </svg>
      );

    case 'jenius':
      return (
        <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
          <rect width="40" height="40" rx="8" fill="#00A4E4" />
          <circle cx="20" cy="12" r="2.6" fill="#FFFFFF" />
          <text x="20" y="27.5" textAnchor="middle" fill="#FFFFFF" fontSize="9.2" fontWeight="800" fontFamily="system-ui, sans-serif">
            jenius
          </text>
        </svg>
      );

    case 'blu':
      return (
        <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
          <rect width="40" height="40" rx="8" fill="#00B5B8" />
          <text x="20" y="25.5" textAnchor="middle" fill="#FFFFFF" fontSize="14.5" fontWeight="900" fontFamily="system-ui, sans-serif" letterSpacing="-0.5">
            blu
          </text>
          <circle cx="31" cy="12" r="2.5" fill="#0F172A" />
        </svg>
      );

    case 'gopay':
      return (
        <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
          <rect width="40" height="40" rx="8" fill="#00AED6" />
          <rect x="10" y="10" width="20" height="13" rx="3.5" fill="#FFFFFF" />
          <circle cx="25.5" cy="16.5" r="2.2" fill="#00AED6" />
          <text x="20" y="33.5" textAnchor="middle" fill="#FFFFFF" fontSize="7.6" fontWeight="900" fontFamily="system-ui, sans-serif">
            gopay
          </text>
        </svg>
      );

    case 'ovo':
      return (
        <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
          <rect width="40" height="40" rx="8" fill="#4C3494" />
          <text x="20" y="24.5" textAnchor="middle" fill="#FFFFFF" fontSize="12.5" fontWeight="900" fontFamily="system-ui, sans-serif" letterSpacing="0.5">
            OVO
          </text>
        </svg>
      );

    case 'dana':
      return (
        <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
          <rect width="40" height="40" rx="8" fill="#118EEA" />
          <path d="M10 15C13 12.5 17 12.5 20 15C23 17.5 27 17.5 30 15" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" fill="none" />
          <text x="20" y="30" textAnchor="middle" fill="#FFFFFF" fontSize="9.8" fontWeight="900" fontFamily="system-ui, sans-serif">
            DANA
          </text>
        </svg>
      );

    case 'shopeepay':
      return (
        <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
          <rect width="40" height="40" rx="8" fill="#EE4D2D" />
          <path d="M14 14V12C14 9.5 16.7 8 20 8C23.3 8 26 9.5 26 12V14" stroke="#FFFFFF" strokeWidth="2" fill="none" />
          <rect x="10" y="13.5" width="20" height="17.5" rx="3.5" fill="#FFFFFF" />
          <text x="20" y="26.5" textAnchor="middle" fill="#EE4D2D" fontSize="11" fontWeight="900" fontFamily="system-ui, sans-serif">
            S
          </text>
        </svg>
      );

    case 'linkaja':
      return (
        <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
          <rect width="40" height="40" rx="8" fill="#E31E24" />
          <text x="20" y="19" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="900" fontFamily="system-ui, sans-serif">
            Link
          </text>
          <text x="20" y="29.5" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="900" fontFamily="system-ui, sans-serif">
            Aja!
          </text>
        </svg>
      );

    case 'bibit':
      return (
        <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
          <rect width="40" height="40" rx="8" fill="#00AB6B" />
          <path d="M20 22V14M20 15C20 11 24 9 28 10C27 14 24 16 20 16M20 17C20 13 16 11 12 12C13 16 16 18 20 18" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <text x="20" y="33" textAnchor="middle" fill="#FFFFFF" fontSize="8.8" fontWeight="900" fontFamily="system-ui, sans-serif">
            Bibit
          </text>
        </svg>
      );

    case 'ajaib':
      return (
        <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
          <rect width="40" height="40" rx="8" fill="#2563EB" />
          <polygon points="20,8 29,22 24,22 20,15 16,22 11,22" fill="#FFFFFF" />
          <text x="20" y="33.5" textAnchor="middle" fill="#FFFFFF" fontSize="8.2" fontWeight="800" fontFamily="system-ui, sans-serif">
            Ajaib
          </text>
        </svg>
      );

    case 'stockbit':
      return (
        <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
          <rect width="40" height="40" rx="8" fill="#059669" />
          <path d="M9 24L16 17L21 21L30 11" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M24 11H30V17" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <text x="20" y="34" textAnchor="middle" fill="#FFFFFF" fontSize="7.2" fontWeight="800" fontFamily="system-ui, sans-serif">
            STOCKBIT
          </text>
        </svg>
      );

    case 'cash':
      return (
        <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
          <rect width="40" height="40" rx="8" fill="#0F766E" />
          <rect x="8" y="12" width="24" height="16" rx="3" fill="none" stroke="#FFFFFF" strokeWidth="2" />
          <circle cx="20" cy="20" r="3.6" fill="#5EEAD4" />
          <circle cx="12.5" cy="16" r="1.2" fill="#FFFFFF" />
          <circle cx="27.5" cy="24" r="1.2" fill="#FFFFFF" />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
          <rect width="40" height="40" rx="8" fill="#334155" />
          <text x="20" y="24.5" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="800" fontFamily="system-ui, sans-serif">
            {fallbackInitials}
          </text>
        </svg>
      );
  }
};

export const BankLogo: React.FC<BankLogoProps> = ({
  provider,
  name,
  size = 'md',
  className = '',
}) => {
  const brand = resolveBankBrand(provider, name);
  const initials = (name || brand.shortName || 'AK')
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 2)
    .toUpperCase() || 'AK';

  return (
    <div
      className={`${SIZE_CLASSES[size]} overflow-hidden shrink-0 inline-flex items-center justify-center ring-1 ring-black/5 dark:ring-white/10 select-none ${className}`}
      title={brand.label}
    >
      {renderBrandSvg(brand.provider, initials)}
    </div>
  );
};
