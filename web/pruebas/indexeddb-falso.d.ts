export interface BaseFalsa {
	version: number;
	tablas: Map<string, Map<string, Record<string, unknown>>>;
}
export function indexedDBFalso(): { bases: Map<string, BaseFalsa> };
