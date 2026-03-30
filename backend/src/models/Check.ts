import { DataTypes, Model, Sequelize } from "sequelize";
import type { CheckAlertConfig, DegradationThresholds } from "../types/check";

export class Check extends Model {
  declare id: number;
  declare hashId: string;
  declare name: string;
  declare scriptContent: string;
  declare environment: string;
  declare userId: number;
  declare previousRunStatus: string | null;
  declare scheduleInterval: number | null;
  declare alertPolicy: string;
  declare alertConfig: CheckAlertConfig | null;
  declare alertChannelIds: string[] | null;
  declare degradationThresholds: DegradationThresholds | null;
  declare suite: string | null;
  declare command: string | null;
  declare executionMode: string;
  declare isActive: boolean;
  declare groupId: number | null;
  declare lastScheduledAt: Date | null;
  declare createdAt: Date;
  declare updatedAt: Date;
}

export function initCheck(sequelize: Sequelize): typeof Check {
  Check.init(
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      hashId: {
        type: DataTypes.STRING(64),
        unique: true,
        allowNull: false,
        field: "hash_id",
      },
      name: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      scriptContent: {
        type: DataTypes.TEXT,
        allowNull: false,
        field: "script_content",
      },
      environment: {
        type: DataTypes.STRING(50),
        allowNull: false,
        defaultValue: "production",
      },
      userId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: "user_id",
      },
      previousRunStatus: {
        type: DataTypes.STRING,
        allowNull: true,
        field: "previous_run_status",
      },
      scheduleInterval: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: "schedule_interval",
      },
      alertPolicy: {
        type: DataTypes.STRING(10),
        allowNull: false,
        defaultValue: "global",
        field: "alert_policy",
      },
      alertConfig: {
        type: DataTypes.JSONB,
        allowNull: true,
        field: "alert_config",
      },
      alertChannelIds: {
        type: DataTypes.JSONB,
        allowNull: true,
        defaultValue: null,
        field: "alert_channel_ids",
      },
      degradationThresholds: {
        type: DataTypes.JSONB,
        allowNull: true,
        defaultValue: null,
        field: "degradation_thresholds",
      },
      suite: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
      command: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      executionMode: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: "script",
        field: "execution_mode",
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
        field: "is_active",
      },
      groupId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: "group_id",
      },
      lastScheduledAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: "last_scheduled_at",
      },
    },
    {
      sequelize,
      tableName: "checks",
      underscored: true,
      timestamps: true,
    },
  );

  return Check;
}
