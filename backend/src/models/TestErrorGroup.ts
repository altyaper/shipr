import { DataTypes, Model, Sequelize } from "sequelize";

export class TestErrorGroup extends Model {
  declare id: number;
  declare hashId: string;
  declare checkHashId: string;
  declare message: string;
  declare firstSeen: Date;
  declare lastSeen: Date;
  declare eventCount: number;
  declare errorCategory: string;
  declare status: string;
  declare createdAt: Date;
  declare updatedAt: Date;
}

export function initTestErrorGroup(sequelize: Sequelize): typeof TestErrorGroup {
  TestErrorGroup.init(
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
      message: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      firstSeen: {
        type: DataTypes.DATE,
        allowNull: false,
        field: "first_seen",
      },
      lastSeen: {
        type: DataTypes.DATE,
        allowNull: false,
        field: "last_seen",
      },
      eventCount: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1,
        field: "event_count",
      },
      errorCategory: {
        type: DataTypes.STRING(30),
        allowNull: false,
        defaultValue: "other",
        field: "error_category",
      },
      status: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: "active",
      },
    },
    {
      sequelize,
      tableName: "test_error_groups",
      underscored: true,
      timestamps: true,
    },
  );

  return TestErrorGroup;
}
