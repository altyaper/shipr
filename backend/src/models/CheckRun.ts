import { DataTypes, Model, Sequelize } from "sequelize";
import type { PlaywrightTestReport, ConsoleEntry, NetworkEntry, NavigationEntry } from "../types/job";
import type { DegradationEvent } from "../types/check";

export class CheckRun extends Model {
  declare id: number;
  declare hashId: string;
  declare checkHashId: string;
  declare status: string;
  declare durationMs: number | null;
  declare logs: string | null;
  declare report: PlaywrightTestReport | null;
  declare consoleLogs: ConsoleEntry[] | null;
  declare networkLogs: NetworkEntry[] | null;
  declare navigations: NavigationEntry[] | null;
  declare degradationReasons: DegradationEvent[] | null;
  declare retryCount: number;
  declare createdAt: Date;
}

export function initCheckRun(sequelize: Sequelize): typeof CheckRun {
  CheckRun.init(
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      hashId: {
        type: DataTypes.STRING(64),
        allowNull: false,
        unique: true,
        field: "hash_id",
      },
      checkHashId: {
        type: DataTypes.STRING(64),
        allowNull: false,
        field: "check_hash_id",
        references: {
          model: "checks",
          key: "hash_id",
        },
        onDelete: "CASCADE",
      },
      status: {
        type: DataTypes.STRING(20),
        allowNull: false,
      },
      durationMs: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: "duration_ms",
      },
      logs: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      report: {
        type: DataTypes.JSONB,
        allowNull: true,
      },
      consoleLogs: {
        type: DataTypes.JSONB,
        allowNull: true,
        field: "console_logs",
      },
      networkLogs: {
        type: DataTypes.JSONB,
        allowNull: true,
        field: "network_logs",
      },
      navigations: {
        type: DataTypes.JSONB,
        allowNull: true,
      },
      degradationReasons: {
        type: DataTypes.JSONB,
        allowNull: true,
        field: "degradation_reasons",
      },
      retryCount: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
        field: "retry_count",
      },
    },
    {
      sequelize,
      tableName: "check_runs",
      underscored: true,
      timestamps: true,
      updatedAt: false,
    },
  );

  return CheckRun;
}
