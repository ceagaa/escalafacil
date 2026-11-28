import { useMemo } from "react";
import SearchCombobox from "./SearchCombobox";
import type { Cidade } from "../types";

interface CityComboboxProps {
  cidades: Cidade[];
  value?: string | null;
  onChange: (value: string) => void;
  onValidate?: (valid: boolean) => void;
  disabled?: boolean;
  loading?: boolean;
}

/**
 * Combobox de cidade (IBGE): digite para filtrar ou escolha na lista.
 * Mantém a API histórica usada pelos formulários de evento.
 */
export default function CityCombobox({
  cidades,
  value,
  onChange,
  onValidate,
  disabled,
  loading,
}: CityComboboxProps) {
  const options = useMemo(
    () => cidades.map((cidade) => ({ value: cidade.nome, label: cidade.nome })),
    [cidades]
  );

  return (
    <SearchCombobox
      label="Cidade"
      options={options}
      value={value}
      onChange={onChange}
      onValidate={onValidate}
      disabled={disabled}
      loading={loading}
      disabledPlaceholder="Selecione a UF primeiro"
      loadingPlaceholder="Carregando cidades..."
      emptyMessage="Nenhuma cidade encontrada"
      invalidMessage="Por favor, selecione uma cidade válida da lista."
      remainingLabel={(remaining) => `+${remaining} cidades restantes`}
      clearLabel="Limpar busca"
    />
  );
}
