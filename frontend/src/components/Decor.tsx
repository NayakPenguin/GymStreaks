// Small hand-drawn style graphics: flame mascot, dumbbell logo, sparklines, doodle strokes.
import { Text, View } from 'react-native';
import Svg, { Circle, Ellipse, Line, Path, Polyline, Rect } from 'react-native-svg';
import { font, makeStyles, useTheme } from '../theme';

// Hero flame: lime flame with an ink outline and teardrop, plus three doodle sparks (art from change request #4).
export function FlameMascot({ size = 96 }: { size?: number }) {
  const { colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 8 240 270">
      {/* sparks */}
      <Line x1={14} y1={96} x2={40} y2={100} stroke={colors.ink} strokeWidth={7} strokeLinecap="round" />
      <Line x1={40} y1={46} x2={62} y2={66} stroke={colors.ink} strokeWidth={7} strokeLinecap="round" />
      <Line x1={77} y1={16} x2={81} y2={40} stroke={colors.ink} strokeWidth={7} strokeLinecap="round" />
      {/* flame: tall centre tongue, a smaller tongue each side, round base */}
      <Path
        d="M130 52 C141 86 146 120 150 158 C166 146 185 131 198 110 C215 140 223 168 219 196 C213 240 179 266 138 266 C95 266 59 238 57 198 C55 164 70 138 90 118 C96 135 102 149 110 160 C107 120 112 86 130 52 Z"
        fill={colors.lime}
        stroke={colors.ink}
        strokeWidth={8}
        strokeLinejoin="round"
      />
      {/* teardrop */}
      <Path d="M138 163 C150 185 166 199 166 216 C166 233 153 244 137 244 C121 244 109 233 109 216 C109 198 126 185 138 163 Z" fill={colors.ink} />
    </Svg>
  );
}

// App logo: yellow flame with barbell plates cut out (traced from the brand artwork).
export const LOGO_YELLOW = '#FDCD05';
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <Svg width={(size * 662) / 918} height={size} viewBox="296 168 662 918">
      <Path fill={LOGO_YELLOW} fillRule="evenodd" d={LOGO_PATH} />
    </Svg>
  );
}
const LOGO_PATH =
  'M661.5 1078.5C742.4 1067.6 814.1 1027.3 868.4 962.4C938.9 878.1 966.5 772.1 945.9 665C938.6 627.6 921.6 582.1 902.3 548.5C893.8 533.8 892.9 533.8 875.6 551.2C858.5 568.5 841.9 579.4 832 580C816 580.9 814.1 577.4 821 559.9C850.5 485.8 852.4 417.7 827 343.5C820.8 325.3 813.6 310 800.1 286.6C774.8 242.6 719.4 193.8 674.7 176.1C656.9 169 648.9 175.9 655.3 192.5C665.8 219.7 669.6 265.4 664.1 296.5C654.6 349.6 629.8 396.9 594.5 429C569.9 451.3 550.9 457.4 546.2 444.5C544.8 440.7 543.3 409.8 543.1 383.3C542.9 364.2 535.7 365.2 505 388.8C425.4 450 355.6 539.6 323.3 622C311.2 652.9 301 688.3 301 699.8L301 702L383.8 702C429.3 702 467.1 701.6 467.8 701.2C469.2 700.3 470 697.3 476.1 672C492 606 506.1 551.7 508.4 547.7C512.3 541.1 517.2 536.6 524.1 533.1L530.3 530L565.4 530C605.8 530 606.6 530.2 614.8 539.5C621.5 547.2 623.3 555.6 620.5 566C610.6 601.7 593.2 672.6 586 706C584.2 714.1 576.8 746.6 573.5 760.5C566.2 791.2 563.8 801.7 558.4 827C556.4 836.1 554.5 845.1 554 847C553.6 848.9 552.3 854.8 551.2 860C550 865.2 548.2 873.8 547 879C545.9 884.2 544.5 890.8 544 893.5C536.7 931.1 533.1 938.5 518.4 945.2C511 948.6 447.2 948.8 440 945.4C434 942.6 429.3 937.7 426.4 931.2C422.8 923.3 422.8 923.3 432 880C433.7 872 435.8 862.1 436.6 858C437.5 853.9 439.7 843.8 441.6 835.5C443.5 827.3 446.4 814.2 448.1 806.5C449.8 798.8 451.8 789.9 452.5 786.8C453.2 783.6 453.5 780.8 453.2 780.5C452.9 780.2 418.9 780 377.7 780L302.7 780L303.5 787.2C305.3 806.2 315.4 841.9 326.1 867.4C377.2 989.2 480.2 1069.2 600 1080C613.6 1081.2 647.4 1080.4 661.5 1078.5ZM590.5 919.3C571.9 914.7 566.6 900.1 573.3 871.5C574.8 864.9 577 855.2 578.1 850C579.2 844.8 580.8 837.8 581.5 834.5C582.3 831.2 583.8 824.5 584.9 819.5C585.9 814.5 587.8 806.2 589 801C590.2 795.8 592.5 785.2 594.2 777.5C597.8 760.7 597.7 761.3 603 738C605.3 727.8 607.6 717.5 608.1 715C609.1 710.2 617.2 675.8 619.4 667C636.6 599.3 638.2 594.7 646.3 586.3C654.6 577.7 655.1 577.6 691.8 577.2C728.3 576.8 731.4 577.2 739.1 583.8C749.4 592.6 750 600.9 742.9 629.9C730.8 679.3 723.6 709.1 719.1 728.5C717.4 735.6 715.6 743.1 715 745C713.3 750.8 707.1 777.5 703.5 794.5C701.6 803.3 699.5 812.5 698.9 815C696.9 823.4 687.7 865.3 685.9 874C680.3 902.1 677.9 907.5 668.4 914.1C660.3 919.6 657.6 920 623.5 919.9C606.5 919.8 591.6 919.5 590.5 919.3ZM726.9 883.5C719.2 879.5 714 871 714 862.2C714 859.6 715.6 850.4 717.5 841.9C719.5 833.4 721.6 824.2 722.1 821.5C723.7 814.3 724.5 810.6 727 800C728.2 794.8 729.6 788.9 730 787C732.1 777.1 740.5 741.8 743.6 729.5C745.5 721.8 749.1 707.4 751.6 697.5C765.4 642.1 765.7 641.1 774 633.7C782.3 626.2 783.7 626 820.5 626L852.6 626L857.8 628.6C866.2 632.8 872 641.7 872 650.4C872 652.9 867.1 674.4 861.1 698.2C855.2 722 849.3 745.8 848.1 751C846.8 756.2 844.5 765.9 843 772.5C835 805.9 829.8 827.8 826.5 842.5C820.5 869.3 819.8 871.2 813.2 877.8C805.1 886 805.1 886 766 885.9C731.6 885.9 731.5 885.9 726.9 883.5Z';

// Dumbbell with lime plates. The outline follows the text colour (black in light mode, cream in dark) unless `color` is set.
export function DumbbellMark({ size = 26, color: colorProp }: { size?: number; color?: string }) {
  const { colors } = useTheme();
  const color = colorProp ?? colors.text;
  return (
    <Svg width={size} height={size * 0.62} viewBox="0 0 40 25">
      <Line x1={8} y1={12.5} x2={32} y2={12.5} stroke={color} strokeWidth={3} strokeLinecap="round" />
      <Rect x={3} y={4} width={7} height={17} rx={2.5} fill={colors.lime} stroke={color} strokeWidth={2.6} />
      <Rect x={30} y={4} width={7} height={17} rx={2.5} fill={colors.lime} stroke={color} strokeWidth={2.6} />
    </Svg>
  );
}

// Doodle avatar: friendly face on a lime tile (placeholder until profile photos exist).
export function Avatar({ size = 96 }: { size?: number }) {
  const { colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Rect x={0} y={0} width={100} height={100} rx={22} fill={colors.lime} />
      {/* shirt */}
      <Path d="M18 100 C20 80 34 72 50 72 C66 72 80 80 82 100 Z" fill={colors.ink} />
      {/* neck + face */}
      <Rect x={43} y={60} width={14} height={14} rx={5} fill="#F6D7BE" stroke={colors.ink} strokeWidth={2.5} />
      <Ellipse cx={50} cy={46} rx={19} ry={21} fill="#F6D7BE" stroke={colors.ink} strokeWidth={3} />
      {/* hair */}
      <Path d="M30 44 C28 26 40 18 52 19 C64 19 73 27 70 42 C66 34 58 31 50 34 C43 36 36 37 30 44 Z" fill={colors.ink} />
      {/* face */}
      <Circle cx={43} cy={48} r={2.4} fill={colors.ink} />
      <Circle cx={58} cy={48} r={2.4} fill={colors.ink} />
      <Path d="M43 56 Q50.5 62 58 56" stroke={colors.ink} strokeWidth={2.8} strokeLinecap="round" fill="none" />
      {/* sparks */}
      <Line x1={82} y1={22} x2={88} y2={14} stroke={colors.ink} strokeWidth={3} strokeLinecap="round" />
      <Line x1={84} y1={32} x2={93} y2={30} stroke={colors.ink} strokeWidth={3} strokeLinecap="round" />
    </Svg>
  );
}

// Logo: flame mark + wordmark.
export function Brand({ size = 18 }: { size?: number }) {
  const styles = useStyles();
  return (
    <View style={styles.brand}>
      <LogoMark size={size * 1.55} />
      {/* One line, never scaled by the system font size, with a little end room so no glyph gets clipped */}
      <Text style={[styles.brandText, { fontSize: size }]} numberOfLines={1} allowFontScaling={false}>
        GymStreaks
      </Text>
    </View>
  );
}

// Tiny line chart for stat cards.
export function Sparkline({ data, color, width = 80, height = 26 }: { data: number[]; color: string; width?: number; height?: number }) {
  const min = Math.min(...data);
  const max = Math.max(...data);
  const pad = 3;
  const points = data
    .map((v, i) => {
      const x = pad + (i / (data.length - 1)) * (width - pad * 2);
      const y = pad + (1 - (v - min) / (max - min || 1)) * (height - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <Svg width={width} height={height}>
      <Polyline points={points} fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

const useStyles = makeStyles((colors) => ({
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandText: { fontFamily: font.bold, color: colors.text, letterSpacing: -0.3, paddingRight: 2, flexShrink: 0 },
}));
