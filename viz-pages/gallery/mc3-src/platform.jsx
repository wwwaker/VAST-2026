import cx from "classnames";
import {
  ZoomIn as In,
  ZoomOut as Out,
  Maximize as Fit,
  Bot,
  FileText,
  BookOpen,
  ScanEye,
  ShieldCheck,
  Flag,
  GitFork,
} from "lucide-react";
export const cn = cx;
export const reportError = console.error;
export const ZoomIn = () => <In size={16} />,
  ZoomOut = () => <Out size={16} />,
  Maximize = () => <Fit size={16} />;
export const Button = ({ variant, size, ...rest }) => <button {...rest} />;
export function renderFilterIcon(type) {
  const Icon =
    {
      AGENT: Bot,
      GENERATION: FileText,
      RETRIEVER: BookOpen,
      EVALUATOR: ScanEye,
      GUARDRAIL: ShieldCheck,
      EVENT: Flag,
      CHAIN: GitFork,
    }[type] || FileText;
  return <Icon size={15} style={{ flexShrink: 0 }} />;
}
