import { DataTypes, Model, Sequelize } from "sequelize";

export class AlertChannel extends Model {
  declare id: number;
  declare hashId: string;
  declare type: string;
  declare name: string;
  declare config: Record<string, any>;
  declare enabled: boolean;
  declare userId: number | null;
  declare createdAt: Date;
  declare updatedAt: Date;
}

export function initAlertChannel(sequelize: Sequelize): typeof AlertChannel {
  AlertChannel.init(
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
      type: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      name: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      config: {
        type: DataTypes.JSONB,
        allowNull: false,
        defaultValue: {},
      },
      enabled: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      userId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: "user_id",
      },
    },
    {
      sequelize,
      tableName: "alert_channels",
      underscored: true,
      timestamps: true,
    },
  );

  return AlertChannel;
}
