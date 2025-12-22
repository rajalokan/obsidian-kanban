import update from 'immutability-helper';
import { Item } from '../types';

export function setTaskStatus(item: Item, checkChar: string, checked: boolean) {
  return update(item, {
    data: {
      checkChar: { $set: checkChar },
      checked: { $set: checked },
    },
  });
}
