import { DataTypes, Model, Sequelize } from "sequelize";

export class Heartbeat extends Model {
  declare id: number;
  declare hashId: string;
  declare name: string;
  declare status: string;
  declare periodSeconds: number;
  declare graceSeconds: number;
  declare lastPingAt: Date | null;
  declare alertPolicy: string;
  declare alertConfig: Record<string, any>;
  declare alertChannelIds: string[];
  declare consecutiveFailures: number;
  declare userId: number | null;
  declare createdAt: Date;
  declare updatedAt: Date;
}

export function initHeartbeat(sequelize: Sequelize): typeof Heartbeat {
  Heartbeat.init(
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
      status: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: "new",
      },
      periodSeconds: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: "period_seconds",
      },
      graceSeconds: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: "grace_seconds",
      },
      lastPingAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: "last_ping_at",
      },
      alertPolicy: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: "global",
        field: "alert_policy",
      },
      alertConfig: {
        type: DataTypes.JSONB,
        allowNull: false,
        defaultValue: {},
        field: "alert_config",
      },
      alertChannelIds: {
        type: DataTypes.ARRAY(DataTypes.TEXT),
        allowNull: false,
        defaultValue: [],
        field: "alert_channel_ids",
      },
      consecutiveFailures: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
        field: "consecutive_failures",
      },
      userId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: "user_id",
      },
    },
    {
      sequelize,
      tableName: "heartbeats",
      underscored: true,
      timestamps: true,
    },
  );

  return Heartbeat;
}
