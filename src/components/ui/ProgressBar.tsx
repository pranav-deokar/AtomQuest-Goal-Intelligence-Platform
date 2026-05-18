import { clsx } from '../../lib/utils';

interface ProgressBarProps {
  value: number;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  color?: 'blue' | 'emerald' | 'amber' | 'red';
}

const sizeH = { sm: 'h-1', md: 'h-1.5', lg: 'h-2' };
const colorMap = {
  blue: 'from-blue-500 to-blue-400',
  emerald: 'from-emerald-500 to-emerald-400',
  amber: 'from-amber-500 to-amber-400',
  red: 'from-red-500 to-red-400',
};

function getColor(value: number): 'emerald' | 'blue' | 'amber' | 'red' {
  if (value >= 80) return 'emerald';
  if (value >= 50) return 'blue';
  if (value >= 25) return 'amber';
  return 'red';
}

export default function ProgressBar({ value, className, size = 'md', showLabel, color }: ProgressBarProps) {
  const resolvedColor = color ?? getColor(value);
  const clampedValue = Math.max(0, Math.min(100, value));

  return (
    <div className={clsx('flex items-center gap-2', className)}>
      <div className={clsx('flex-1 bg-white/[0.06] rounded-full overflow-hidden', sizeH[size])}>
        <div
          className={clsx('h-full rounded-full bg-gradient-to-r transition-all duration-500', colorMap[resolvedColor])}
          style={{ width: `${clampedValue}%` }}
        />
      </div>
      {showLabel && (
        <span className="text-xs text-[#9CA3AF] w-8 text-right">{Math.round(clampedValue)}%</span>
      )}
    </div>
  );
}
