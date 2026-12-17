import type {TranslationDictionary} from '../../i18n/translations';
import type {ValidatedFileKind} from '../../services/security';
import type {HistoryStatus, ToolId} from '../../types';

export interface ToolProps {
  t: TranslationDictionary;
  initialFiles?: File[];
  onRecordHistory: (entry: {
    fileName: string;
    outputFileName: string;
    toolId: ToolId;
    conversionType: string;
    inputSize: number;
    outputSize: number;
    status: HistoryStatus;
    note?: string;
  }) => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', title: string, desc?: string) => void;
  onSaveToVault?: (
    blob: Blob,
    fileName: string,
    kind: ValidatedFileKind,
    toolId: ToolId
  ) => Promise<void>;
}
