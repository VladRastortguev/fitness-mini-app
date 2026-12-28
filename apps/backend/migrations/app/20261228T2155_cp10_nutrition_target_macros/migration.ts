#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/210c4280772c3fff77d8c54b3e5b4323dfc136b6399f110d6f6b7dda1886422b/contract';
import startContract from '../../snapshots/210c4280772c3fff77d8c54b3e5b4323dfc136b6399f110d6f6b7dda1886422b/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/d92571aaad9606289d6e227732295ca344e1cf9b263565772fc3c0df79a8face/contract';
import endContract from '../../snapshots/d92571aaad9606289d6e227732295ca344e1cf9b263565772fc3c0df79a8face/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropCheckConstraint({
        schema: 'public',
        table: 'nutrition_targets',
        constraint: 'nutrition_target_values_positive_3fcecef3',
      }),
      this.addColumn({
        schema: 'public',
        table: 'nutrition_targets',
        column: col('macro_target_mode', 'text', {
          notNull: true,
          default: lit('GRAMS'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'nutrition_targets',
        column: col('target_carbs_percent', 'numeric(5,2)', {
          codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 5, scale: 2 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'nutrition_targets',
        column: col('target_fat_percent', 'numeric(5,2)', {
          codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 5, scale: 2 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'nutrition_targets',
        column: col('target_protein_percent', 'numeric(5,2)', {
          codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 5, scale: 2 } },
        }),
      }),
      this.dropNotNull({
        schema: 'public',
        table: 'nutrition_targets',
        column: 'weight_kg_at_calculation',
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'nutrition_targets',
        constraint: 'nutrition_target_values_positive_db02fd53',
        expression: sql`(("weight_kg_at_calculation" IS NULL OR "weight_kg_at_calculation" > 0) AND "target_calories" > 0)`,
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'nutrition_targets',
        constraint: 'nutrition_targets_macro_target_mode_check_60a86570',
        expression: sql`"macro_target_mode" IN ('PERCENTAGES', 'GRAMS')`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
