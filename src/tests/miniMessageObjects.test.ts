import { TextComponent, type TextObject } from 'book-and-quill';
import { describe, expect, it } from 'vitest';
import {
  jsonTextToMiniMessage,
  miniMessageToJsonText,
  miniMessageToTextComponent,
} from '../df/minimessage';

const cases: Array<{ name: string; component: TextObject; tag: string }> = [
  {
    name: 'default atlas',
    component: { object: 'atlas', sprite: 'minecraft:item/diamond' },
    tag: "<sprite:'minecraft:item/diamond'/>",
  },
  {
    name: 'custom atlas and sprite namespaces',
    component: { object: 'atlas', atlas: 'custom:items', sprite: 'custom:item/ruby' },
    tag: "<sprite:'custom:items':'custom:item/ruby'/>",
  },
  {
    name: 'player name',
    component: { object: 'player', player: { name: 'Example' } },
    tag: "<head:'Example'/>",
  },
  {
    name: 'player UUID',
    component: { object: 'player', player: { id: '1f085b2d-9548-4159-a8c7-f3ccdf0c2054' } },
    tag: "<head:'1f085b2d-9548-4159-a8c7-f3ccdf0c2054'/>",
  },
  {
    name: 'texture path',
    component: { object: 'player', player: { texture: 'minecraft:entity/player/wide/steve' } },
    tag: "<head:'minecraft:entity/player/wide/steve'/>",
  },
  {
    name: 'hat disabled',
    component: { object: 'player', player: { name: 'Example', hat: false } },
    tag: "<head:'Example':false/>",
  },
  {
    name: 'hat enabled',
    component: { object: 'player', player: { name: 'Example', hat: true } },
    tag: "<head:'Example':true/>",
  },
  { name: 'default head', component: { object: 'player', player: {} }, tag: '<head/>' },
  {
    name: 'default head without hat',
    component: { object: 'player', player: { hat: false } },
    tag: '<head:false/>',
  },
];

describe('MiniMessage sprite/head conversion', () => {
  it.each(cases)('round-trips $name through native SNBT', ({ component, tag }) => {
    expect(jsonTextToMiniMessage(JSON.stringify(component), '1.21.9')).toBe(tag);
    const native = miniMessageToJsonText(tag, '1.21.9');
    expect(TextComponent.fromString(native, { minecraftVersion: '1.21.9' }).toJSON()).toMatchObject(
      { extra: [component] },
    );
    expect(jsonTextToMiniMessage(native, '1.21.9')).toBe(tag);
  });

  it('converts signed Minecraft UUID integer arrays into a canonical head UUID', () => {
    const native =
      '{object:player,player:{id:[I;520641325,-1790426791,-1463290932,-552853420],hat:false}}';
    expect(jsonTextToMiniMessage(native, '1.21.9')).toBe(
      "<head:'1f085b2d-9548-4159-a8c7-f3ccdf0c2054':false/>",
    );
  });

  it('parses the documented unquoted tag forms and quoted resource locations', () => {
    expect(
      miniMessageToTextComponent(
        '<sprite:blocks:block/stone><sprite:"minecraft:items":item/porkchop><head:Example:false>',
      ).toJSON(),
    ).toMatchObject({
      extra: [
        { object: 'atlas', atlas: 'blocks', sprite: 'block/stone' },
        { object: 'atlas', atlas: 'minecraft:items', sprite: 'item/porkchop' },
        { object: 'player', player: { name: 'Example', hat: false } },
      ],
    });
  });

  it('keeps object tags readable in native previews targeting older Minecraft versions', () => {
    const source = 'Before <sprite:items:item/diamond><head:Example:false> After';
    const native = miniMessageToJsonText(source, '1.21.4');
    expect(TextComponent.fromString(native, { minecraftVersion: '1.21.4' }).toJSON()).toMatchObject(
      { extra: [{ text: source }] },
    );
  });
});
