import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import Select, { type SelectChangeEvent } from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";

const ENVIRONMENTS = ["development", "staging", "production"] as const;

export type Environment = (typeof ENVIRONMENTS)[number];

interface EnvironmentSelectorProps {
  value: Environment;
  onChange: (env: Environment) => void;
  disabled?: boolean;
}

export default function EnvironmentSelector({ value, onChange, disabled }: EnvironmentSelectorProps) {
  const handleChange = (e: SelectChangeEvent) => {
    onChange(e.target.value as Environment);
  };

  return (
    <FormControl size="small" sx={{ minWidth: 160 }}>
      <InputLabel>Environment</InputLabel>
      <Select
        value={value}
        label="Environment"
        onChange={handleChange}
        disabled={disabled}
      >
        {ENVIRONMENTS.map((env) => (
          <MenuItem key={env} value={env}>
            {env.charAt(0).toUpperCase() + env.slice(1)}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}
