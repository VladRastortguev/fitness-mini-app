#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/2120b58c111304102613642ed4d6419b3bd6bbe218b3235aebb34876fc132aed/contract';
import endContract from '../../snapshots/2120b58c111304102613642ed4d6419b3bd6bbe218b3235aebb34876fc132aed/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/d92571aaad9606289d6e227732295ca344e1cf9b263565772fc3c0df79a8face/contract';
import startContract from '../../snapshots/d92571aaad9606289d6e227732295ca344e1cf9b263565772fc3c0df79a8face/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropConstraint({
        schema: 'public',
        table: 'food_product_servings',
        constraint: 'food_product_servings_product_id_name_key',
      }),
      this.addColumn({
        schema: 'public',
        table: 'food_product_servings',
        column: col('is_active', 'bool', {
          notNull: true,
          default: lit(true),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
      this.createIndex({
        schema: 'public',
        table: 'food_product_servings',
        index: 'active_food_product_serving_name_key_55cb3d0d',
        columns: ['product_id', 'name'],
        extras: { where: sql`("is_active" = true)`, unique: true },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
