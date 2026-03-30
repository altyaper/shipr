import { DataTypes, Model, Sequelize } from "sequelize";

export class User extends Model {
  declare id: number;
  declare hashId: string;
  declare email: string;
  declare passwordHash: string | null;
  declare googleId: string | null;
  declare githubId: string | null;
  declare avatarUrl: string | null;
  declare isEmailConfirmed: boolean;
  declare emailConfirmationToken: string | null;
  declare emailConfirmationExpiresAt: Date | null;
  declare passwordResetToken: string | null;
  declare passwordResetExpiresAt: Date | null;
  declare createdAt: Date;
  declare updatedAt: Date;
}

export function initUser(sequelize: Sequelize): typeof User {
  User.init(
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
      email: {
        type: DataTypes.STRING(255),
        unique: true,
        allowNull: false,
      },
      passwordHash: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: "password_hash",
      },
      googleId: {
        type: DataTypes.STRING(255),
        allowNull: true,
        unique: true,
        field: "google_id",
      },
      githubId: {
        type: DataTypes.STRING(255),
        allowNull: true,
        unique: true,
        field: "github_id",
      },
      avatarUrl: {
        type: DataTypes.STRING(512),
        allowNull: true,
        field: "avatar_url",
      },
      isEmailConfirmed: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        field: "is_email_confirmed",
      },
      emailConfirmationToken: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: "email_confirmation_token",
      },
      emailConfirmationExpiresAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: "email_confirmation_expires_at",
      },
      passwordResetToken: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: "password_reset_token",
      },
      passwordResetExpiresAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: "password_reset_expires_at",
      },
    },
    {
      sequelize,
      tableName: "users",
      underscored: true,
      timestamps: true,
    },
  );

  return User;
}
