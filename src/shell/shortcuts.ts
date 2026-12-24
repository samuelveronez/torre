export type Shortcut='search'|'capture'|null;
type Key=Pick<KeyboardEvent,'key'|'ctrlKey'|'metaKey'|'altKey'|'repeat'|'target'>;

/** Ctrl+K focuses the search and C opens the capture. Neither runs over an open dialog or menu, and C never while typing. */
export function shortcutFor(e:Key):Shortcut{
 const key=e.key?.toLowerCase();
 const search=(e.ctrlKey||e.metaKey)&&key==='k';
 const capture=key==='c'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.repeat;
 if(!search&&!capture)return null;
 if(document.querySelector('dialog[open],[role=dialog]:not([inert]),[role=alertdialog],[role=menu]'))return null;
 if(search)return 'search';
 const target=e.target as HTMLElement|null;
 return target?.closest?.('input,textarea,select,[contenteditable=true]')?null:'capture';
}
