import {Compass,Sun,LayoutDashboard,Inbox,ListChecks,CalendarDays,Radar,Users,Sparkles,Settings} from 'lucide-react';

// Grupos: main (dia a dia), follow (acompanhar) e footer (rodapé fixo). A ordem aqui é a do menu.
// key é o valor salvo em `page` (não renomear); label é o texto exibido.
export const navItems=[
 {key:'Home',label:'Meu dia',icon:Sun,group:'main'},
 {key:'Caixa de entrada',label:'Caixa de entrada',icon:Inbox,group:'main'},
 {key:'Tarefas',label:'Tarefas',icon:ListChecks,group:'main'},
 {key:'Planejamento',label:'Agenda semanal',icon:CalendarDays,group:'main'},
 {key:'Painel',label:'Painel',icon:LayoutDashboard,group:'follow'},
 {key:'Radar',label:'Radar',icon:Radar,group:'follow'},
 {key:'Conversas',label:'Pessoas e conversas',icon:Users,group:'follow'},
 {key:'Modo IA',label:'Modo IA',icon:Sparkles,group:'footer'},
 {key:'Baía',label:'Baía',icon:Compass,group:'footer'},
 {key:'Configurações',label:'Configurações',icon:Settings,group:'footer'},
] as const;

export type NavItem=typeof navItems[number];

export type ShellCounts={home:number;inbox:number;tasks:number;labels:Record<string,number>};
