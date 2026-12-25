#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/210c4280772c3fff77d8c54b3e5b4323dfc136b6399f110d6f6b7dda1886422b/contract';
import endContract from '../../snapshots/210c4280772c3fff77d8c54b3e5b4323dfc136b6399f110d6f6b7dda1886422b/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createSchema({ schema: 'public' }),
      this.createTable({
        schema: 'public',
        table: 'admin_audit_logs',
        columns: [
          col('action', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('admin_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('after_data', 'jsonb', { codecRef: { codecId: 'pg/jsonb@1' } }),
          col('before_data', 'jsonb', { codecRef: { codecId: 'pg/jsonb@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('entity_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('entity_type', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'admin_notifications',
        columns: [
          col('admin_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('body', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('read_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('task_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'admin_task_items',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('details', 'jsonb', { codecRef: { codecId: 'pg/jsonb@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('recommended_action', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('reference_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('reference_type', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('resolved_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('OPEN'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('task_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'admin_task_items_reference_type_check_88d70b01',
            sql`"reference_type" IN ('PROGRAM_TEMPLATE_EXERCISE', 'USER_PROGRAM_EXERCISE', 'WORKOUT_SESSION_EXERCISE', 'FOOD_DIARY_ENTRY')`,
          ),
          checkExpression(
            'admin_task_items_status_check_ece5aa04',
            sql`"status" IN ('OPEN', 'RESOLVED', 'DISMISSED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'admin_tasks',
        columns: [
          col('assigned_admin_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('created_by_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('dependency_snapshot', 'jsonb', { codecRef: { codecId: 'pg/jsonb@1' } }),
          col('description', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('entity_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('entity_type', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('resolved_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('OPEN'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('type', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'admin_tasks_entity_type_check_3f7bcd6d',
            sql`"entity_type" IN ('USER', 'EXERCISE', 'WORKOUT_PROGRAM', 'FOOD_PRODUCT', 'EDUCATIONAL_ARTICLE', 'GENERAL')`,
          ),
          checkExpression(
            'admin_tasks_status_check_aafdeb3d',
            sql`"status" IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'DISMISSED')`,
          ),
          checkExpression(
            'admin_tasks_type_check_1a77576f',
            sql`"type" IN ('CONTENT_DEPENDENCY_REVIEW', 'CONTENT_MODERATION', 'USER_REVIEW', 'GENERAL')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'auth_sessions',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('expires_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('ip_address', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('last_used_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('revoked_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('session_type', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('token_hash', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('user_agent', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('user_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'auth_sessions_session_type_check_8c6c397e',
            sql`"session_type" IN ('MINI_APP', 'ADMIN_OIDC')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'body_measurements',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('measured_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('measurement_type', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('unit', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('user_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('value', 'numeric(10,2)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 10, scale: 2 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('body_measurement_value_nonnegative_805833af', sql`("value" >= 0)`),
          checkExpression(
            'body_measurements_measurement_type_check_5109e9b1',
            sql`"measurement_type" IN ('WEIGHT', 'BODY_FAT_PERCENT', 'WAIST', 'CHEST', 'HIPS', 'THIGH', 'ARM')`,
          ),
          checkExpression(
            'body_measurements_unit_check_de91d81b',
            sql`"unit" IN ('KG', 'PERCENT', 'CM')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'content_moderation_events',
        columns: [
          col('action', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('actor_user_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('comment', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('entity_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('entity_type', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('from_status', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('to_status', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'content_moderation_events_action_check_50950703',
            sql`"action" IN ('SUBMITTED', 'APPROVED', 'REJECTED', 'RETURNED_FOR_CHANGES')`,
          ),
          checkExpression(
            'content_moderation_events_entity_type_check_ff1f73b0',
            sql`"entity_type" IN ('EXERCISE', 'WORKOUT_PROGRAM', 'FOOD_PRODUCT')`,
          ),
          checkExpression(
            'content_moderation_events_from_status_check_bb87c6bb',
            sql`"from_status" IN ('NOT_REQUIRED', 'NOT_SUBMITTED', 'PENDING', 'APPROVED', 'REJECTED')`,
          ),
          checkExpression(
            'content_moderation_events_to_status_check_286380fa',
            sql`"to_status" IN ('NOT_REQUIRED', 'NOT_SUBMITTED', 'PENDING', 'APPROVED', 'REJECTED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'cycle_settings',
        columns: [
          col('average_cycle_length_days', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('average_period_length_days', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('predictions_enabled', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('tracking_enabled', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('user_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'educational_articles',
        columns: [
          col('archived_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('body_markdown', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('category_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('cover_media_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('created_by_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('excerpt', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('publication_status', 'text', {
            notNull: true,
            default: lit('DRAFT'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('published_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('slug', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('updated_by_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'educational_articles_publication_status_check_e1a54219',
            sql`"publication_status" IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'educational_categories',
        columns: [
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('slug', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'equipment_items',
        columns: [
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('slug', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'exercise_equipment',
        columns: [
          col('equipment_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('exercise_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['exercise_id', 'equipment_id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'exercise_media',
        columns: [
          col('exercise_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('is_primary', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('media_asset_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('sort_order', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'exercise_muscle_groups',
        columns: [
          col('exercise_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('is_primary', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('muscle_group_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['exercise_id', 'muscle_group_id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'exercises',
        columns: [
          col('archived_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('created_by_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('difficulty', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('instructions', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('moderation_status', 'text', {
            notNull: true,
            default: lit('NOT_SUBMITTED'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('owner_user_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('publication_status', 'text', {
            notNull: true,
            default: lit('DRAFT'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('published_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('slug', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('updated_by_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'exercises_difficulty_check_78bc9a2e',
            sql`"difficulty" IN ('BEGINNER', 'INTERMEDIATE', 'ADVANCED')`,
          ),
          checkExpression(
            'exercises_moderation_status_check_8fb1e2b4',
            sql`"moderation_status" IN ('NOT_REQUIRED', 'NOT_SUBMITTED', 'PENDING', 'APPROVED', 'REJECTED')`,
          ),
          checkExpression(
            'exercises_publication_status_check_e1a54219',
            sql`"publication_status" IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'food_categories',
        columns: [
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('slug', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'food_diary_entries',
        columns: [
          col('base_quantity_snapshot', 'numeric(10,2)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 10, scale: 2 } },
          }),
          col('base_unit_snapshot', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('calories_kcal', 'numeric(8,2)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 8, scale: 2 } },
          }),
          col('carbs_g', 'numeric(8,2)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 8, scale: 2 } },
          }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('eaten_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('fat_g', 'numeric(8,2)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 8, scale: 2 } },
          }),
          col('food_product_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('meal_type', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('product_name_snapshot', 'text', {
            notNull: true,
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('protein_g', 'numeric(8,2)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 8, scale: 2 } },
          }),
          col('quantity_unit', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('quantity_value', 'numeric(10,2)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 10, scale: 2 } },
          }),
          col('serving_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('serving_name_snapshot', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('user_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'food_diary_entries_base_unit_snapshot_check_5a5a39e5',
            sql`"base_unit_snapshot" IN ('GRAM', 'MILLILITER')`,
          ),
          checkExpression(
            'food_diary_entries_meal_type_check_098e8de0',
            sql`"meal_type" IN ('BREAKFAST', 'LUNCH', 'DINNER', 'SNACK')`,
          ),
          checkExpression(
            'food_diary_entries_quantity_unit_check_fdee1341',
            sql`"quantity_unit" IN ('GRAM', 'MILLILITER', 'PORTION')`,
          ),
          checkExpression(
            'food_diary_portion_requires_serving_8e312d62',
            sql`("quantity_unit" <> 'PORTION' OR "serving_id" IS NOT NULL)`,
          ),
          checkExpression(
            'food_diary_quantity_positive_5e83309c',
            sql`("quantity_value" > 0 AND "base_quantity_snapshot" > 0)`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'food_product_servings',
        columns: [
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('is_default', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('product_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('quantity_in_base_unit', 'numeric(10,2)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 10, scale: 2 } },
          }),
          col('sort_order', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'food_serving_quantity_positive_6ab712c4',
            sql`("quantity_in_base_unit" > 0)`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'food_products',
        columns: [
          col('archived_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('brand', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('calories_per_100', 'numeric(8,2)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 8, scale: 2 } },
          }),
          col('carbs_per_100', 'numeric(8,2)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 8, scale: 2 } },
          }),
          col('category_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('created_by_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('fat_per_100', 'numeric(8,2)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 8, scale: 2 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('moderation_status', 'text', {
            notNull: true,
            default: lit('NOT_SUBMITTED'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('nutrition_basis', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('owner_user_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('protein_per_100', 'numeric(8,2)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 8, scale: 2 } },
          }),
          col('publication_status', 'text', {
            notNull: true,
            default: lit('DRAFT'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('published_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('updated_by_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'food_product_nutrition_nonnegative_1b1c3dd7',
            sql`("calories_per_100" >= 0 AND "protein_per_100" >= 0 AND "fat_per_100" >= 0 AND "carbs_per_100" >= 0)`,
          ),
          checkExpression(
            'food_products_moderation_status_check_8fb1e2b4',
            sql`"moderation_status" IN ('NOT_REQUIRED', 'NOT_SUBMITTED', 'PENDING', 'APPROVED', 'REJECTED')`,
          ),
          checkExpression(
            'food_products_nutrition_basis_check_5d0fdf9d',
            sql`"nutrition_basis" IN ('GRAM', 'MILLILITER')`,
          ),
          checkExpression(
            'food_products_publication_status_check_e1a54219',
            sql`"publication_status" IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'media_assets',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('mime_type', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('original_filename', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('size_bytes', 'int8', { notNull: true, codecRef: { codecId: 'pg/int8@1' } }),
          col('storage_key', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('uploaded_by_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'menstrual_periods',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('end_date', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('start_date', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('user_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'menstrual_period_date_range_valid_eedc5d64',
            sql`("end_date" IS NULL OR "end_date" >= "start_date")`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'muscle_groups',
        columns: [
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('slug', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'notification_deliveries',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('failure_code', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('idempotency_key', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('scheduled_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('sent_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('PENDING'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('telegram_message_id', 'int8', { codecRef: { codecId: 'pg/int8@1' } }),
          col('type', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('user_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'notification_deliveries_status_check_42093f5f',
            sql`"status" IN ('PENDING', 'SENT', 'FAILED', 'CANCELLED')`,
          ),
          checkExpression(
            'notification_deliveries_type_check_4f5c9d06',
            sql`"type" IN ('WORKOUT_REMINDER', 'CYCLE_REMINDER')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'notification_preferences',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('enabled', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('lead_days', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('lead_minutes', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('local_time', 'time', { codecRef: { codecId: 'pg/time-string@1' } }),
          col('type', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('user_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'notification_preferences_type_check_4f5c9d06',
            sql`"type" IN ('WORKOUT_REMINDER', 'CYCLE_REMINDER')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'nutrition_targets',
        columns: [
          col('activity_factor', 'numeric(4,2)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 4, scale: 2 } },
          }),
          col('activity_level', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('age_at_calculation', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('bmr_kcal', 'numeric(8,2)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 8, scale: 2 } },
          }),
          col('calculation_method', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('calculation_sex', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('effective_from', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('effective_to', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('formula_version', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('goal_type', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('height_cm_at_calculation', 'numeric(5,2)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 5, scale: 2 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('target_calories', 'numeric(8,2)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 8, scale: 2 } },
          }),
          col('target_carbs_g', 'numeric(8,2)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 8, scale: 2 } },
          }),
          col('target_fat_g', 'numeric(8,2)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 8, scale: 2 } },
          }),
          col('target_protein_g', 'numeric(8,2)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 8, scale: 2 } },
          }),
          col('tdee_kcal', 'numeric(8,2)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 8, scale: 2 } },
          }),
          col('user_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('weight_kg_at_calculation', 'numeric(8,2)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 8, scale: 2 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'nutrition_target_values_positive_3fcecef3',
            sql`("weight_kg_at_calculation" > 0 AND "target_calories" > 0)`,
          ),
          checkExpression(
            'nutrition_targets_activity_level_check_e05db41c',
            sql`"activity_level" IN ('SEDENTARY', 'LIGHTLY_ACTIVE', 'MODERATELY_ACTIVE', 'VERY_ACTIVE', 'EXTRA_ACTIVE')`,
          ),
          checkExpression(
            'nutrition_targets_calculation_method_check_16297d34',
            sql`"calculation_method" IN ('MIFFLIN_ST_JEOR', 'MANUAL')`,
          ),
          checkExpression(
            'nutrition_targets_calculation_sex_check_bfb9f259',
            sql`"calculation_sex" IN ('FEMALE', 'MALE')`,
          ),
          checkExpression(
            'nutrition_targets_goal_type_check_ed43b49d',
            sql`"goal_type" IN ('WEIGHT_LOSS', 'MUSCLE_GAIN', 'MAINTAIN_WEIGHT', 'GENERAL_FITNESS', 'STRENGTH')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'program_day_exercises',
        columns: [
          col('exercise_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('program_day_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('reps_max', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('reps_min', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('rest_seconds', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('sort_order', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('target_duration_seconds', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('target_sets', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'program_exercise_reps_max_positive_6c2bb9d7',
            sql`("reps_max" IS NULL OR "reps_max" > 0)`,
          ),
          checkExpression(
            'program_exercise_reps_min_positive_1b834d79',
            sql`("reps_min" IS NULL OR "reps_min" > 0)`,
          ),
          checkExpression(
            'program_exercise_reps_range_valid_ac233e24',
            sql`("reps_min" IS NULL OR "reps_max" IS NULL OR "reps_min" <= "reps_max")`,
          ),
          checkExpression(
            'program_exercise_sets_positive_beb893a6',
            sql`("target_sets" IS NULL OR "target_sets" > 0)`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'program_days',
        columns: [
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('is_rest_day', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('program_week_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('slot_number', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'program_day_slot_between_1_and_7_bd4bcae8',
            sql`("slot_number" BETWEEN 1 AND 7)`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'program_weeks',
        columns: [
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('program_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('week_number', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('program_week_number_positive_73a99981', sql`("week_number" >= 1)`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'scheduled_workouts',
        columns: [
          col('assignment_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('completed_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('scheduled_date', 'date', {
            notNull: true,
            codecRef: { codecId: 'pg/date-string@1' },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('PLANNED'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('user_program_day_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'scheduled_workouts_status_check_f15192a4',
            sql`"status" IN ('PLANNED', 'COMPLETED', 'SKIPPED', 'CANCELLED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'user_consents',
        columns: [
          col('consent_type', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('granted_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('policy_version', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('revoked_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('user_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'user_consents_consent_type_check_58ba8ae8',
            sql`"consent_type" IN ('TERMS', 'PRIVACY', 'CYCLE_DATA_PROCESSING')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'user_goals',
        columns: [
          col('completed_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('goal_type', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('started_on', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('ACTIVE'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('target_date', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
          col('target_unit', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('target_value', 'numeric(10,2)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 10, scale: 2 } },
          }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('user_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'user_goals_goal_type_check_ed43b49d',
            sql`"goal_type" IN ('WEIGHT_LOSS', 'MUSCLE_GAIN', 'MAINTAIN_WEIGHT', 'GENERAL_FITNESS', 'STRENGTH')`,
          ),
          checkExpression(
            'user_goals_status_check_7337ba71',
            sql`"status" IN ('ACTIVE', 'COMPLETED', 'CANCELLED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'user_profiles',
        columns: [
          col('activity_level', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('birth_date', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
          col('calculation_sex', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('height_cm', 'numeric(5,2)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 5, scale: 2 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('training_experience', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('user_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'profile_height_positive_9f4a67bb',
            sql`("height_cm" IS NULL OR "height_cm" > 0)`,
          ),
          checkExpression(
            'user_profiles_activity_level_check_e05db41c',
            sql`"activity_level" IN ('SEDENTARY', 'LIGHTLY_ACTIVE', 'MODERATELY_ACTIVE', 'VERY_ACTIVE', 'EXTRA_ACTIVE')`,
          ),
          checkExpression(
            'user_profiles_calculation_sex_check_bfb9f259',
            sql`"calculation_sex" IN ('FEMALE', 'MALE')`,
          ),
          checkExpression(
            'user_profiles_training_experience_check_1d2cc8a5',
            sql`"training_experience" IN ('BEGINNER', 'INTERMEDIATE', 'ADVANCED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'user_program_assignments',
        columns: [
          col('cancelled_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('completed_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('paused_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('program_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('program_name_snapshot', 'text', {
            notNull: true,
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('source_program_version', 'int4', {
            notNull: true,
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('start_date', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('ACTIVE'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('user_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'user_program_assignments_status_check_e63cd711',
            sql`"status" IN ('ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'user_program_days',
        columns: [
          col('assignment_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('is_rest_day', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('notes_snapshot', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('slot_number', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('source_program_day_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('title_snapshot', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('week_number', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('weekday', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'user_program_day_slot_valid_4bfa2567',
            sql`("week_number" >= 1 AND "slot_number" BETWEEN 1 AND 7)`,
          ),
          checkExpression(
            'user_program_days_weekday_check_fe15739f',
            sql`"weekday" IN ('MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'user_program_exercises',
        columns: [
          col('exercise_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('exercise_name_snapshot', 'text', {
            notNull: true,
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('reps_max', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('reps_min', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('rest_seconds', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('sort_order', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('source_program_exercise_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('target_duration_seconds', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('target_sets', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('user_program_day_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'user_settings',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('height_unit', 'text', {
            notNull: true,
            default: lit('CM'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('language', 'text', {
            notNull: true,
            default: lit('ru'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('timezone', 'text', {
            notNull: true,
            default: lit('UTC'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('user_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('weight_unit', 'text', {
            notNull: true,
            default: lit('KG'),
            codecRef: { codecId: 'pg/text@1' },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'user_settings_height_unit_check_6e01d980',
            sql`"height_unit" IN ('CM', 'INCH')`,
          ),
          checkExpression(
            'user_settings_weight_unit_check_e991462a',
            sql`"weight_unit" IN ('KG', 'LB')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'users',
        columns: [
          col('bot_started_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('deleted_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('first_name', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('language_code', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('last_name', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('role', 'text', {
            notNull: true,
            default: lit('USER'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('ACTIVE'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('telegram_chat_id', 'int8', { codecRef: { codecId: 'pg/int8@1' } }),
          col('telegram_user_id', 'int8', { notNull: true, codecRef: { codecId: 'pg/int8@1' } }),
          col('telegram_username', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('telegram_username_normalized', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'users_role_check_a8bee70d',
            sql`"role" IN ('USER', 'ADMIN', 'SUPER_ADMIN')`,
          ),
          checkExpression(
            'users_status_check_15e9af0c',
            sql`"status" IN ('ACTIVE', 'BLOCKED', 'DELETED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'workout_programs',
        columns: [
          col('archived_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('cover_media_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('created_by_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('difficulty', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('duration_weeks', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('goal_type', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('moderation_status', 'text', {
            notNull: true,
            default: lit('NOT_SUBMITTED'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('owner_user_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('publication_status', 'text', {
            notNull: true,
            default: lit('DRAFT'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('published_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('slug', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('updated_by_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('version', 'int4', {
            notNull: true,
            default: lit(1),
            codecRef: { codecId: 'pg/int4@1' },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'workout_programs_difficulty_check_78bc9a2e',
            sql`"difficulty" IN ('BEGINNER', 'INTERMEDIATE', 'ADVANCED')`,
          ),
          checkExpression(
            'workout_programs_goal_type_check_ed43b49d',
            sql`"goal_type" IN ('WEIGHT_LOSS', 'MUSCLE_GAIN', 'MAINTAIN_WEIGHT', 'GENERAL_FITNESS', 'STRENGTH')`,
          ),
          checkExpression(
            'workout_programs_moderation_status_check_8fb1e2b4',
            sql`"moderation_status" IN ('NOT_REQUIRED', 'NOT_SUBMITTED', 'PENDING', 'APPROVED', 'REJECTED')`,
          ),
          checkExpression(
            'workout_programs_publication_status_check_e1a54219',
            sql`"publication_status" IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'workout_session_exercises',
        columns: [
          col('exercise_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('exercise_name_snapshot', 'text', {
            notNull: true,
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('planned_reps_max', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('planned_reps_min', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('planned_rest_seconds', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('planned_sets', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('sort_order', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('user_program_exercise_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('workout_session_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'workout_sessions',
        columns: [
          col('completed_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('scheduled_workout_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('started_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('IN_PROGRESS'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('user_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'workout_sessions_status_check_74f94760',
            sql`"status" IN ('IN_PROGRESS', 'COMPLETED', 'CANCELLED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'workout_sets',
        columns: [
          col('completed_reps', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('duration_seconds', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('is_completed', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('planned_reps', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('session_exercise_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('set_number', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('weight_kg', 'numeric(8,2)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 8, scale: 2 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'workout_set_completed_reps_nonnegative_6d09869d',
            sql`("completed_reps" IS NULL OR "completed_reps" >= 0)`,
          ),
          checkExpression('workout_set_number_positive_86a0c3e7', sql`("set_number" >= 1)`),
          checkExpression(
            'workout_set_weight_nonnegative_737f1eff',
            sql`("weight_kg" IS NULL OR "weight_kg" >= 0)`,
          ),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'admin_task_items',
        constraint: 'admin_task_reference_key',
        columns: ['task_id', 'reference_type', 'reference_id'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'auth_sessions',
        constraint: 'auth_sessions_token_hash_key',
        columns: ['token_hash'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'cycle_settings',
        constraint: 'cycle_settings_user_id_key',
        columns: ['user_id'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'educational_articles',
        constraint: 'educational_articles_slug_key',
        columns: ['slug'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'educational_categories',
        constraint: 'educational_categories_name_key',
        columns: ['name'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'educational_categories',
        constraint: 'educational_categories_slug_key',
        columns: ['slug'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'equipment_items',
        constraint: 'equipment_items_name_key',
        columns: ['name'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'equipment_items',
        constraint: 'equipment_items_slug_key',
        columns: ['slug'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'exercise_media',
        constraint: 'exercise_media_exercise_id_media_asset_id_key',
        columns: ['exercise_id', 'media_asset_id'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'exercises',
        constraint: 'exercises_slug_key',
        columns: ['slug'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'food_categories',
        constraint: 'food_categories_name_key',
        columns: ['name'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'food_categories',
        constraint: 'food_categories_slug_key',
        columns: ['slug'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'food_product_servings',
        constraint: 'food_product_servings_product_id_name_key',
        columns: ['product_id', 'name'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'media_assets',
        constraint: 'media_assets_storage_key_key',
        columns: ['storage_key'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'menstrual_periods',
        constraint: 'menstrual_periods_user_id_start_date_key',
        columns: ['user_id', 'start_date'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'muscle_groups',
        constraint: 'muscle_groups_name_key',
        columns: ['name'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'muscle_groups',
        constraint: 'muscle_groups_slug_key',
        columns: ['slug'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'notification_deliveries',
        constraint: 'notification_deliveries_idempotency_key_key',
        columns: ['idempotency_key'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'notification_preferences',
        constraint: 'notification_preferences_user_id_type_key',
        columns: ['user_id', 'type'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'program_day_exercises',
        constraint: 'program_day_exercises_program_day_id_sort_order_key',
        columns: ['program_day_id', 'sort_order'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'program_days',
        constraint: 'program_days_program_week_id_slot_number_key',
        columns: ['program_week_id', 'slot_number'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'program_weeks',
        constraint: 'program_weeks_program_id_week_number_key',
        columns: ['program_id', 'week_number'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'scheduled_workouts',
        constraint: 'scheduled_workouts_assignment_id_scheduled_date_key',
        columns: ['assignment_id', 'scheduled_date'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'user_consents',
        constraint: 'user_consents_user_id_consent_type_policy_version_key',
        columns: ['user_id', 'consent_type', 'policy_version'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'user_profiles',
        constraint: 'user_profiles_user_id_key',
        columns: ['user_id'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'user_program_days',
        constraint: 'user_day_week_slot_key',
        columns: ['assignment_id', 'week_number', 'slot_number'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'user_program_days',
        constraint: 'user_day_week_weekday_key',
        columns: ['assignment_id', 'week_number', 'weekday'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'user_program_exercises',
        constraint: 'user_program_exercise_order_key',
        columns: ['user_program_day_id', 'sort_order'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'user_settings',
        constraint: 'user_settings_user_id_key',
        columns: ['user_id'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'users',
        constraint: 'users_telegram_chat_id_key',
        columns: ['telegram_chat_id'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'users',
        constraint: 'users_telegram_user_id_key',
        columns: ['telegram_user_id'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'users',
        constraint: 'users_telegram_username_normalized_key',
        columns: ['telegram_username_normalized'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'workout_programs',
        constraint: 'workout_programs_slug_key',
        columns: ['slug'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'workout_session_exercises',
        constraint: 'session_exercise_order_key',
        columns: ['workout_session_id', 'sort_order'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'workout_sessions',
        constraint: 'workout_sessions_scheduled_workout_id_key',
        columns: ['scheduled_workout_id'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'workout_sets',
        constraint: 'workout_sets_session_exercise_id_set_number_key',
        columns: ['session_exercise_id', 'set_number'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'admin_audit_logs',
        index: 'admin_audit_logs_admin_id_created_at_idx_93cb1a5c',
        columns: ['admin_id', 'created_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'admin_audit_logs',
        index: 'admin_audit_logs_admin_id_idx_78cc3551',
        columns: ['admin_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'admin_audit_logs',
        index: 'admin_audit_logs_entity_type_entity_id_idx_4cde03a1',
        columns: ['entity_type', 'entity_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'admin_notifications',
        index: 'admin_notifications_admin_id_idx_78cc3551',
        columns: ['admin_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'admin_notifications',
        index: 'admin_notifications_admin_id_read_at_created_at_idx_00c41cb8',
        columns: ['admin_id', 'read_at', 'created_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'admin_notifications',
        index: 'admin_notifications_task_id_idx_5d5ac774',
        columns: ['task_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'admin_task_items',
        index: 'admin_task_items_reference_type_reference_id_idx_dadfbb04',
        columns: ['reference_type', 'reference_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'admin_task_items',
        index: 'admin_task_items_task_id_idx_5d5ac774',
        columns: ['task_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'admin_task_items',
        index: 'admin_task_items_task_id_status_idx_80f0f69b',
        columns: ['task_id', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'admin_tasks',
        index: 'admin_tasks_assigned_admin_id_idx_0e2ac839',
        columns: ['assigned_admin_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'admin_tasks',
        index: 'admin_tasks_assigned_admin_id_status_idx_918829da',
        columns: ['assigned_admin_id', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'admin_tasks',
        index: 'admin_tasks_created_by_id_idx_2b1d9a03',
        columns: ['created_by_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'admin_tasks',
        index: 'admin_tasks_entity_type_entity_id_idx_4cde03a1',
        columns: ['entity_type', 'entity_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'admin_tasks',
        index: 'admin_tasks_status_created_at_idx_1bbe8adf',
        columns: ['status', 'created_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'auth_sessions',
        index: 'auth_sessions_user_id_expires_at_idx_d5534b1f',
        columns: ['user_id', 'expires_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'auth_sessions',
        index: 'auth_sessions_user_id_idx_6c952402',
        columns: ['user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'auth_sessions',
        index: 'auth_sessions_user_id_revoked_at_idx_4c62e965',
        columns: ['user_id', 'revoked_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'body_measurements',
        index: 'body_measurements_user_id_idx_6c952402',
        columns: ['user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'body_measurements',
        index: 'body_user_type_date_idx_bfad814a',
        columns: ['user_id', 'measurement_type', 'measured_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'content_moderation_events',
        index: 'content_moderation_events_actor_user_id_idx_c46ca325',
        columns: ['actor_user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'content_moderation_events',
        index: 'moderation_actor_created_idx_a88f0726',
        columns: ['actor_user_id', 'created_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'content_moderation_events',
        index: 'moderation_entity_created_idx_e7c1db11',
        columns: ['entity_type', 'entity_id', 'created_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'educational_articles',
        index: 'article_status_category_idx_907063cf',
        columns: ['publication_status', 'category_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'educational_articles',
        index: 'educational_articles_category_id_idx_da7213d4',
        columns: ['category_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'educational_articles',
        index: 'educational_articles_cover_media_id_idx_ec57104f',
        columns: ['cover_media_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'educational_articles',
        index: 'educational_articles_created_by_id_idx_2b1d9a03',
        columns: ['created_by_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'educational_articles',
        index: 'educational_articles_updated_by_id_idx_436647f7',
        columns: ['updated_by_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'exercise_equipment',
        index: 'exercise_equipment_equipment_id_idx_7c7a3830',
        columns: ['equipment_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'exercise_equipment',
        index: 'exercise_equipment_exercise_id_idx_b01d81a7',
        columns: ['exercise_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'exercise_media',
        index: 'exercise_media_exercise_id_idx_b01d81a7',
        columns: ['exercise_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'exercise_media',
        index: 'exercise_media_exercise_id_sort_order_idx_9c359576',
        columns: ['exercise_id', 'sort_order'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'exercise_media',
        index: 'exercise_media_media_asset_id_idx_8cdca53d',
        columns: ['media_asset_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'exercise_muscle_groups',
        index: 'exercise_muscle_groups_exercise_id_idx_b01d81a7',
        columns: ['exercise_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'exercise_muscle_groups',
        index: 'exercise_muscle_groups_muscle_group_id_idx_317bd837',
        columns: ['muscle_group_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'exercises',
        index: 'exercises_created_by_id_idx_2b1d9a03',
        columns: ['created_by_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'exercises',
        index: 'exercises_name_idx_ce87e6ba',
        columns: ['name'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'exercises',
        index: 'exercises_owner_user_id_idx_89229f56',
        columns: ['owner_user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'exercises',
        index: 'exercises_owner_user_id_moderation_status_idx_217cc261',
        columns: ['owner_user_id', 'moderation_status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'exercises',
        index: 'exercises_publication_status_difficulty_idx_77a04d2b',
        columns: ['publication_status', 'difficulty'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'exercises',
        index: 'exercises_updated_by_id_idx_436647f7',
        columns: ['updated_by_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'food_diary_entries',
        index: 'food_diary_entries_food_product_id_idx_21f3c216',
        columns: ['food_product_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'food_diary_entries',
        index: 'food_diary_entries_serving_id_idx_67ce833c',
        columns: ['serving_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'food_diary_entries',
        index: 'food_diary_entries_user_id_eaten_at_idx_709ce4b4',
        columns: ['user_id', 'eaten_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'food_diary_entries',
        index: 'food_diary_entries_user_id_idx_6c952402',
        columns: ['user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'food_product_servings',
        index: 'food_product_servings_product_id_idx_22a2b7d2',
        columns: ['product_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'food_product_servings',
        index: 'food_product_servings_product_id_sort_order_idx_a5aabb17',
        columns: ['product_id', 'sort_order'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'food_products',
        index: 'food_products_category_id_idx_da7213d4',
        columns: ['category_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'food_products',
        index: 'food_products_created_by_id_idx_2b1d9a03',
        columns: ['created_by_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'food_products',
        index: 'food_products_name_idx_ce87e6ba',
        columns: ['name'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'food_products',
        index: 'food_products_owner_user_id_idx_89229f56',
        columns: ['owner_user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'food_products',
        index: 'food_products_owner_user_id_moderation_status_idx_217cc261',
        columns: ['owner_user_id', 'moderation_status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'food_products',
        index: 'food_products_publication_status_category_id_idx_907063cf',
        columns: ['publication_status', 'category_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'food_products',
        index: 'food_products_updated_by_id_idx_436647f7',
        columns: ['updated_by_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'media_assets',
        index: 'media_assets_uploaded_by_id_created_at_idx_604101b7',
        columns: ['uploaded_by_id', 'created_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'media_assets',
        index: 'media_assets_uploaded_by_id_idx_3b353c4a',
        columns: ['uploaded_by_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'menstrual_periods',
        index: 'menstrual_periods_user_id_idx_6c952402',
        columns: ['user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'notification_deliveries',
        index: 'notification_deliveries_status_scheduled_at_idx_a7925155',
        columns: ['status', 'scheduled_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'notification_deliveries',
        index: 'notification_deliveries_user_id_idx_6c952402',
        columns: ['user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'notification_deliveries',
        index: 'notification_deliveries_user_id_scheduled_at_idx_06735386',
        columns: ['user_id', 'scheduled_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'notification_preferences',
        index: 'notification_preferences_user_id_idx_6c952402',
        columns: ['user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'nutrition_targets',
        index: 'nutrition_targets_user_id_effective_from_idx_e2919acf',
        columns: ['user_id', 'effective_from'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'nutrition_targets',
        index: 'nutrition_targets_user_id_idx_6c952402',
        columns: ['user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'nutrition_targets',
        index: 'one_current_nutrition_target_per_user_53ff6b76',
        columns: ['user_id'],
        extras: { where: sql`("effective_to" IS NULL)`, unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'program_day_exercises',
        index: 'program_day_exercises_exercise_id_idx_b01d81a7',
        columns: ['exercise_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'program_day_exercises',
        index: 'program_day_exercises_program_day_id_idx_160529a4',
        columns: ['program_day_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'program_days',
        index: 'program_days_program_week_id_idx_907e3135',
        columns: ['program_week_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'program_weeks',
        index: 'program_weeks_program_id_idx_afabc5fe',
        columns: ['program_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'scheduled_workouts',
        index: 'scheduled_workouts_assignment_id_idx_566acae3',
        columns: ['assignment_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'scheduled_workouts',
        index: 'scheduled_workouts_assignment_id_status_idx_e24d55c1',
        columns: ['assignment_id', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'scheduled_workouts',
        index: 'scheduled_workouts_scheduled_date_status_idx_2f175668',
        columns: ['scheduled_date', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'scheduled_workouts',
        index: 'scheduled_workouts_user_program_day_id_idx_17ee29b7',
        columns: ['user_program_day_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'user_consents',
        index: 'user_consents_user_id_consent_type_idx_96d68f1a',
        columns: ['user_id', 'consent_type'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'user_consents',
        index: 'user_consents_user_id_idx_6c952402',
        columns: ['user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'user_goals',
        index: 'one_active_goal_per_user_1d9abf1e',
        columns: ['user_id'],
        extras: { where: sql`("status" = 'ACTIVE')`, unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'user_goals',
        index: 'user_goals_user_id_idx_6c952402',
        columns: ['user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'user_goals',
        index: 'user_goals_user_id_status_idx_ad5e5afd',
        columns: ['user_id', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'user_program_assignments',
        index: 'one_active_program_per_user_1d9abf1e',
        columns: ['user_id'],
        extras: { where: sql`("status" = 'ACTIVE')`, unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'user_program_assignments',
        index: 'user_program_assignments_program_id_idx_afabc5fe',
        columns: ['program_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'user_program_assignments',
        index: 'user_program_assignments_user_id_idx_6c952402',
        columns: ['user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'user_program_assignments',
        index: 'user_program_assignments_user_id_start_date_idx_2a3f972c',
        columns: ['user_id', 'start_date'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'user_program_assignments',
        index: 'user_program_assignments_user_id_status_idx_ad5e5afd',
        columns: ['user_id', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'user_program_days',
        index: 'user_program_days_assignment_id_idx_566acae3',
        columns: ['assignment_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'user_program_days',
        index: 'user_program_days_assignment_id_weekday_idx_de819cbe',
        columns: ['assignment_id', 'weekday'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'user_program_days',
        index: 'user_program_days_source_program_day_id_idx_74a1d595',
        columns: ['source_program_day_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'user_program_exercises',
        index: 'user_program_exercises_exercise_id_idx_b01d81a7',
        columns: ['exercise_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'user_program_exercises',
        index: 'user_program_exercises_source_program_exercise_id_idx_55aaf579',
        columns: ['source_program_exercise_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'user_program_exercises',
        index: 'user_program_exercises_user_program_day_id_idx_17ee29b7',
        columns: ['user_program_day_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'users',
        index: 'one_super_admin_user_5d13f16c',
        columns: ['role'],
        extras: { where: sql`("role" = 'SUPER_ADMIN' AND "deleted_at" IS NULL)`, unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'users',
        index: 'users_status_role_idx_5cd4f5ae',
        columns: ['status', 'role'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'users',
        index: 'users_telegram_username_idx_2e5aecdf',
        columns: ['telegram_username'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'workout_programs',
        index: 'program_status_goal_diff_idx_82b4d82f',
        columns: ['publication_status', 'goal_type', 'difficulty'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'workout_programs',
        index: 'workout_programs_cover_media_id_idx_ec57104f',
        columns: ['cover_media_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'workout_programs',
        index: 'workout_programs_created_by_id_idx_2b1d9a03',
        columns: ['created_by_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'workout_programs',
        index: 'workout_programs_owner_user_id_idx_89229f56',
        columns: ['owner_user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'workout_programs',
        index: 'workout_programs_owner_user_id_moderation_status_idx_217cc261',
        columns: ['owner_user_id', 'moderation_status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'workout_programs',
        index: 'workout_programs_updated_by_id_idx_436647f7',
        columns: ['updated_by_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'workout_session_exercises',
        index: 'workout_session_exercises_exercise_id_idx_b01d81a7',
        columns: ['exercise_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'workout_session_exercises',
        index: 'workout_session_exercises_user_program_exercise_id_idx_e811ea26',
        columns: ['user_program_exercise_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'workout_session_exercises',
        index: 'workout_session_exercises_workout_session_id_idx_4025b05c',
        columns: ['workout_session_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'workout_sessions',
        index: 'workout_sessions_user_id_idx_6c952402',
        columns: ['user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'workout_sessions',
        index: 'workout_sessions_user_id_started_at_idx_beb66913',
        columns: ['user_id', 'started_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'workout_sessions',
        index: 'workout_sessions_user_id_status_idx_ad5e5afd',
        columns: ['user_id', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'workout_sets',
        index: 'workout_sets_session_exercise_id_idx_c32597fe',
        columns: ['session_exercise_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'admin_audit_logs',
        foreignKey: {
          name: 'admin_audit_logs_admin_id_fkey',
          columns: ['admin_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'admin_notifications',
        foreignKey: {
          name: 'admin_notifications_admin_id_fkey',
          columns: ['admin_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'admin_notifications',
        foreignKey: {
          name: 'admin_notifications_task_id_fkey',
          columns: ['task_id'],
          references: { schema: 'public', table: 'admin_tasks', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'admin_task_items',
        foreignKey: {
          name: 'admin_task_items_task_id_fkey',
          columns: ['task_id'],
          references: { schema: 'public', table: 'admin_tasks', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'admin_tasks',
        foreignKey: {
          name: 'admin_tasks_assigned_admin_id_fkey',
          columns: ['assigned_admin_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'admin_tasks',
        foreignKey: {
          name: 'admin_tasks_created_by_id_fkey',
          columns: ['created_by_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'auth_sessions',
        foreignKey: {
          name: 'auth_sessions_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'body_measurements',
        foreignKey: {
          name: 'body_measurements_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'content_moderation_events',
        foreignKey: {
          name: 'content_moderation_events_actor_user_id_fkey',
          columns: ['actor_user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'cycle_settings',
        foreignKey: {
          name: 'cycle_settings_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'educational_articles',
        foreignKey: {
          name: 'educational_articles_category_id_fkey',
          columns: ['category_id'],
          references: { schema: 'public', table: 'educational_categories', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'educational_articles',
        foreignKey: {
          name: 'educational_articles_cover_media_id_fkey',
          columns: ['cover_media_id'],
          references: { schema: 'public', table: 'media_assets', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'educational_articles',
        foreignKey: {
          name: 'educational_articles_created_by_id_fkey',
          columns: ['created_by_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'educational_articles',
        foreignKey: {
          name: 'educational_articles_updated_by_id_fkey',
          columns: ['updated_by_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'exercise_equipment',
        foreignKey: {
          name: 'exercise_equipment_equipment_id_fkey',
          columns: ['equipment_id'],
          references: { schema: 'public', table: 'equipment_items', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'exercise_equipment',
        foreignKey: {
          name: 'exercise_equipment_exercise_id_fkey',
          columns: ['exercise_id'],
          references: { schema: 'public', table: 'exercises', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'exercise_media',
        foreignKey: {
          name: 'exercise_media_exercise_id_fkey',
          columns: ['exercise_id'],
          references: { schema: 'public', table: 'exercises', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'exercise_media',
        foreignKey: {
          name: 'exercise_media_media_asset_id_fkey',
          columns: ['media_asset_id'],
          references: { schema: 'public', table: 'media_assets', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'exercise_muscle_groups',
        foreignKey: {
          name: 'exercise_muscle_groups_exercise_id_fkey',
          columns: ['exercise_id'],
          references: { schema: 'public', table: 'exercises', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'exercise_muscle_groups',
        foreignKey: {
          name: 'exercise_muscle_groups_muscle_group_id_fkey',
          columns: ['muscle_group_id'],
          references: { schema: 'public', table: 'muscle_groups', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'exercises',
        foreignKey: {
          name: 'exercises_created_by_id_fkey',
          columns: ['created_by_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'exercises',
        foreignKey: {
          name: 'exercises_owner_user_id_fkey',
          columns: ['owner_user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'exercises',
        foreignKey: {
          name: 'exercises_updated_by_id_fkey',
          columns: ['updated_by_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'food_diary_entries',
        foreignKey: {
          name: 'food_diary_entries_food_product_id_fkey',
          columns: ['food_product_id'],
          references: { schema: 'public', table: 'food_products', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'food_diary_entries',
        foreignKey: {
          name: 'food_diary_entries_serving_id_fkey',
          columns: ['serving_id'],
          references: { schema: 'public', table: 'food_product_servings', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'food_diary_entries',
        foreignKey: {
          name: 'food_diary_entries_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'food_product_servings',
        foreignKey: {
          name: 'food_product_servings_product_id_fkey',
          columns: ['product_id'],
          references: { schema: 'public', table: 'food_products', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'food_products',
        foreignKey: {
          name: 'food_products_category_id_fkey',
          columns: ['category_id'],
          references: { schema: 'public', table: 'food_categories', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'food_products',
        foreignKey: {
          name: 'food_products_created_by_id_fkey',
          columns: ['created_by_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'food_products',
        foreignKey: {
          name: 'food_products_owner_user_id_fkey',
          columns: ['owner_user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'food_products',
        foreignKey: {
          name: 'food_products_updated_by_id_fkey',
          columns: ['updated_by_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'media_assets',
        foreignKey: {
          name: 'media_assets_uploaded_by_id_fkey',
          columns: ['uploaded_by_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'menstrual_periods',
        foreignKey: {
          name: 'menstrual_periods_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'notification_deliveries',
        foreignKey: {
          name: 'notification_deliveries_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'notification_preferences',
        foreignKey: {
          name: 'notification_preferences_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'nutrition_targets',
        foreignKey: {
          name: 'nutrition_targets_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'program_day_exercises',
        foreignKey: {
          name: 'program_day_exercises_exercise_id_fkey',
          columns: ['exercise_id'],
          references: { schema: 'public', table: 'exercises', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'program_day_exercises',
        foreignKey: {
          name: 'program_day_exercises_program_day_id_fkey',
          columns: ['program_day_id'],
          references: { schema: 'public', table: 'program_days', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'program_days',
        foreignKey: {
          name: 'program_days_program_week_id_fkey',
          columns: ['program_week_id'],
          references: { schema: 'public', table: 'program_weeks', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'program_weeks',
        foreignKey: {
          name: 'program_weeks_program_id_fkey',
          columns: ['program_id'],
          references: { schema: 'public', table: 'workout_programs', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'scheduled_workouts',
        foreignKey: {
          name: 'scheduled_workouts_assignment_id_fkey',
          columns: ['assignment_id'],
          references: { schema: 'public', table: 'user_program_assignments', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'scheduled_workouts',
        foreignKey: {
          name: 'scheduled_workouts_user_program_day_id_fkey',
          columns: ['user_program_day_id'],
          references: { schema: 'public', table: 'user_program_days', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'user_consents',
        foreignKey: {
          name: 'user_consents_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'user_goals',
        foreignKey: {
          name: 'user_goals_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'user_profiles',
        foreignKey: {
          name: 'user_profiles_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'user_program_assignments',
        foreignKey: {
          name: 'user_program_assignments_program_id_fkey',
          columns: ['program_id'],
          references: { schema: 'public', table: 'workout_programs', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'user_program_assignments',
        foreignKey: {
          name: 'user_program_assignments_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'user_program_days',
        foreignKey: {
          name: 'user_program_days_assignment_id_fkey',
          columns: ['assignment_id'],
          references: { schema: 'public', table: 'user_program_assignments', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'user_program_days',
        foreignKey: {
          name: 'user_program_days_source_program_day_id_fkey',
          columns: ['source_program_day_id'],
          references: { schema: 'public', table: 'program_days', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'user_program_exercises',
        foreignKey: {
          name: 'user_program_exercises_exercise_id_fkey',
          columns: ['exercise_id'],
          references: { schema: 'public', table: 'exercises', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'user_program_exercises',
        foreignKey: {
          name: 'user_program_exercises_source_program_exercise_id_fkey',
          columns: ['source_program_exercise_id'],
          references: { schema: 'public', table: 'program_day_exercises', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'user_program_exercises',
        foreignKey: {
          name: 'user_program_exercises_user_program_day_id_fkey',
          columns: ['user_program_day_id'],
          references: { schema: 'public', table: 'user_program_days', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'user_settings',
        foreignKey: {
          name: 'user_settings_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'workout_programs',
        foreignKey: {
          name: 'workout_programs_cover_media_id_fkey',
          columns: ['cover_media_id'],
          references: { schema: 'public', table: 'media_assets', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'workout_programs',
        foreignKey: {
          name: 'workout_programs_created_by_id_fkey',
          columns: ['created_by_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'workout_programs',
        foreignKey: {
          name: 'workout_programs_owner_user_id_fkey',
          columns: ['owner_user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'workout_programs',
        foreignKey: {
          name: 'workout_programs_updated_by_id_fkey',
          columns: ['updated_by_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'workout_session_exercises',
        foreignKey: {
          name: 'workout_session_exercises_exercise_id_fkey',
          columns: ['exercise_id'],
          references: { schema: 'public', table: 'exercises', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'workout_session_exercises',
        foreignKey: {
          name: 'workout_session_exercises_user_program_exercise_id_fkey',
          columns: ['user_program_exercise_id'],
          references: { schema: 'public', table: 'user_program_exercises', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'workout_session_exercises',
        foreignKey: {
          name: 'workout_session_exercises_workout_session_id_fkey',
          columns: ['workout_session_id'],
          references: { schema: 'public', table: 'workout_sessions', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'workout_sessions',
        foreignKey: {
          name: 'workout_sessions_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'workout_sessions',
        foreignKey: {
          name: 'workout_sessions_scheduled_workout_id_fkey',
          columns: ['scheduled_workout_id'],
          references: { schema: 'public', table: 'scheduled_workouts', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'workout_sets',
        foreignKey: {
          name: 'workout_sets_session_exercise_id_fkey',
          columns: ['session_exercise_id'],
          references: { schema: 'public', table: 'workout_session_exercises', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
