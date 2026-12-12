import { Type, type Static } from '@sinclair/typebox';
export const kinds = ['task','note','project','event'] as const;
export type Kind = typeof kinds[number];
export const RecordInput = Type.Object({
  kind: Type.Union(kinds.map(k=>Type.Literal(k))),
  title: Type.String({minLength:1,maxLength:200}),
  body: Type.String({maxLength:100000}),
  status: Type.Union([Type.Literal('todo'),Type.Literal('doing'),Type.Literal('done')]),
  priority: Type.Union([Type.Literal('normal'),Type.Literal('high')]),
  date: Type.String({maxLength:10,pattern:'^$|^\\d{4}-\\d{2}-\\d{2}$'}),
  startsAt: Type.String({maxLength:40}), endsAt: Type.String({maxLength:40}),
  projectId: Type.String({maxLength:36}),
}, {additionalProperties:false});
export type RecordInputType = Static<typeof RecordInput>;
export interface WorkRecord extends RecordInputType {id:string;version:number;createdAt:string;updatedAt:string;deletedAt:string|null}
export interface Attachment {id:string;name:string;size:number;recordId:string;createdAt:string}
export interface AppState {initialized:boolean;authenticated:boolean;csrf?:string;database:string;maxUploadMb:number}
