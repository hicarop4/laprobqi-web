"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { FileUp, Plus, RotateCcw, Save, Search, Trash2 } from "lucide-react";

import { EquipamentoInvalidoError, equipamentoService } from "@/services/equipamento.service";
import { reservaService } from "@/services/reserva.service";
import { useTempoReal } from "@/hooks/use-tempo-real";
import { filtrarPorNome, type Equipamento } from "@/models/equipamento";
import { agruparReservas } from "@/models/reserva";
import { planejarImportacaoEquipamentos } from "@/models/importacao";
import { FormularioEquipamento } from "@/components/equipamentos/formulario-equipamento";
import { DialogoImportacao } from "@/components/gestao/dialogo-importacao";
import { CLASSE_CELULA } from "@/components/gestao/tabela-estoque";
import { DialogoConfirmacao } from "@/components/ui/dialogo-confirmacao";
import { Botao } from "@/components/ui/botao";
import { Campo } from "@/components/ui/campo";
import { Alerta } from "@/components/ui/alerta";
import { Esqueleto } from "@/components/ui/esqueleto";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import { notificar } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

interface Rascunho {
  nome: string;
  descricao: string;
  linkPop: string;
}

const rascunhoDe = (e: Equipamento): Rascunho => ({
  nome: e.nome,
  descricao: e.descricao,
  linkPop: e.linkPop ?? "",
});

/** O rascunho como será salvo: o service tira os espaços das pontas. */
const sentido = (r: Rascunho) =>
  JSON.stringify([r.nome.trim(), r.descricao.trim(), r.linkPop.trim()]);

/**
 * CAMADA DE APRESENTAÇÃO — equipamentos em tabela, na Gestão do Coordenador
 * (RF-10): nome, descrição e POP editados no lugar, manutenção num clique e
 * importação por CSV. Excluir cancela as reservas que ainda não terminaram,
 * como na tela do equipamento — a confirmação avisa quantas são.
 */
export function TabelaEquipamentos() {
  const t = useTranslations("gestao");
  const { dados, carregando, erro } = useTempoReal(equipamentoService.escutar, []);
  const { dados: reservas } = useTempoReal(reservaService.escutarAtivas, []);
  const [busca, setBusca] = useState("");
  const [cadastrando, setCadastrando] = useState(false);
  const [importando, setImportando] = useState(false);
  const [excluindo, setExcluindo] = useState<Equipamento | null>(null);
  const equipamentos = useMemo(() => filtrarPorNome(dados ?? [], busca), [dados, busca]);
  const reservasDoExcluido = excluindo
    ? agruparReservas((reservas ?? []).filter((r) => r.equipamentoId === excluindo.id)).length
    : 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Campo
          type="search"
          rotulo={t("buscarEquipamento")}
          rotuloOculto
          icone={Search}
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder={t("buscarEquipamento")}
          className="w-full max-w-sm"
          classeContainer="h-[46px]"
        />
        <div className="flex flex-wrap gap-2">
          <Botao variante="contorno" onClick={() => setImportando(true)}>
            <FileUp aria-hidden className="h-[18px] w-[18px]" />
            {t("importarCsv")}
          </Botao>
          <Botao variante="primario" onClick={() => setCadastrando(true)}>
            <Plus aria-hidden className="h-[18px] w-[18px]" />
            {t("novoEquipamento")}
          </Botao>
        </div>
      </div>

      {erro && <Alerta>{t("erroCarregar")}</Alerta>}
      {carregando && <Esqueleto className="h-64" />}
      {!carregando && !erro && equipamentos.length === 0 && (
        <EstadoVazio titulo={busca ? t("vazioBusca", { termo: busca }) : t("vazioEquipamentos")} />
      )}

      {!carregando && !erro && equipamentos.length > 0 && (
        <div className="relative overflow-x-auto rounded-cartao border border-contorno bg-white">
          <table className="w-full min-w-[860px] text-left">
            <thead className="bg-areia-cartao text-[11.5px] font-extrabold uppercase tracking-[0.06em] text-tinta-fraca">
              <tr>
                <th className="w-[220px] px-3 py-2.5">{t("colunas.nome")}</th>
                <th className="px-2 py-2.5">{t("colunas.descricao")}</th>
                <th className="w-[230px] px-2 py-2.5">{t("colunas.pop")}</th>
                <th className="w-[130px] px-2 py-2.5">{t("colunas.manutencao")}</th>
                <th className="w-[124px] px-3 py-2.5">
                  <span className="sr-only">{t("colunas.acoes")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {equipamentos.map((e) => (
                <LinhaEquipamento key={e.id} equipamento={e} aoExcluir={() => setExcluindo(e)} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      <FormularioEquipamento aberto={cadastrando} aoFechar={() => setCadastrando(false)} />
      <DialogoImportacao
        aberto={importando}
        aoFechar={() => setImportando(false)}
        titulo={t("importacao.tituloEquipamentos")}
        colunas={t("importacao.colunasEquipamentos")}
        planejar={(tabela) => planejarImportacaoEquipamentos(tabela, dados ?? [])}
        importar={(linhas) => equipamentoService.importar(linhas)}
      />
      <DialogoConfirmacao
        aberto={excluindo !== null}
        aoFechar={() => setExcluindo(null)}
        titulo={t("excluirEquipamento.titulo")}
        descricao={
          reservasDoExcluido > 0
            ? t("excluirEquipamento.comReservas", {
                nome: excluindo?.nome ?? "",
                n: reservasDoExcluido,
              })
            : t("excluirEquipamento.descricao", { nome: excluindo?.nome ?? "" })
        }
        rotuloConfirmar={t("excluir")}
        rotuloCancelar={t("cancelar")}
        perigo
        aoConfirmar={async () => {
          try {
            await equipamentoService.excluir(excluindo!.id!, true);
            notificar(t("excluido"));
          } catch {
            return t("erros.excluir");
          }
        }}
      />
    </div>
  );
}

function LinhaEquipamento({
  equipamento,
  aoExcluir,
}: {
  equipamento: Equipamento;
  aoExcluir: () => void;
}) {
  const t = useTranslations("gestao");
  const original = useMemo(() => rascunhoDe(equipamento), [equipamento]);
  const [r, setR] = useState(original);
  const [salvando, setSalvando] = useState(false);
  const [alternando, setAlternando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [base, setBase] = useState(original);
  if (base !== original) {
    setBase(original);
    if (sentido(r) === sentido(base) || sentido(r) === sentido(original)) setR(original);
  }
  const alterado = sentido(r) !== sentido(original);
  const muda = (campo: keyof Rascunho, valor: string) =>
    setR((atual) => ({ ...atual, [campo]: valor }));

  async function salvar() {
    setErro(null);
    setSalvando(true);
    try {
      await equipamentoService.editar(equipamento.id!, r);
      notificar(t("salvo", { nome: r.nome }));
    } catch (e) {
      setErro(
        e instanceof EquipamentoInvalidoError
          ? t(e.motivo === "nome-vazio" ? "erros.nomeVazio" : "erros.popInvalido")
          : t("erros.salvar"),
      );
    } finally {
      setSalvando(false);
    }
  }

  async function alternarManutencao() {
    setErro(null);
    setAlternando(true);
    try {
      await equipamentoService.alternarManutencao(equipamento.id!, !equipamento.emManutencao);
    } catch {
      setErro(t("erros.salvar"));
    } finally {
      setAlternando(false);
    }
  }

  const rotulo = (campo: string) =>
    t("celula", { campo: t(`colunas.${campo}`), nome: equipamento.nome });

  return (
    <>
      <tr
        className={cn("border-t border-contorno-suave align-middle", alterado && "bg-ouro-tint/30")}
      >
        <td className="px-3 py-2">
          <input
            aria-label={rotulo("nome")}
            value={r.nome}
            onChange={(e) => muda("nome", e.target.value)}
            className={CLASSE_CELULA}
          />
        </td>
        <td className="px-2 py-2">
          <input
            aria-label={rotulo("descricao")}
            value={r.descricao}
            onChange={(e) => muda("descricao", e.target.value)}
            className={CLASSE_CELULA}
          />
        </td>
        <td className="px-2 py-2">
          <input
            aria-label={rotulo("pop")}
            type="url"
            value={r.linkPop}
            onChange={(e) => muda("linkPop", e.target.value)}
            placeholder="https://…"
            className={CLASSE_CELULA}
          />
        </td>
        <td className="px-2 py-2">
          <button
            type="button"
            role="switch"
            aria-checked={equipamento.emManutencao}
            aria-label={rotulo("manutencao")}
            onClick={alternarManutencao}
            disabled={alternando}
            className="flex items-center gap-2 text-[12.5px] font-bold text-tinta-media disabled:opacity-60"
          >
            <span
              aria-hidden
              className={cn(
                "relative h-5 w-9 rounded-full transition-colors",
                equipamento.emManutencao ? "bg-ouro-escuro" : "bg-contorno-forte",
              )}
            >
              <span
                className={cn(
                  "absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-[left]",
                  equipamento.emManutencao ? "left-[18px]" : "left-0.5",
                )}
              />
            </span>
            {equipamento.emManutencao ? t("sim") : t("nao")}
          </button>
        </td>
        <td className="px-3 py-2">
          <div className="flex justify-end gap-1">
            {alterado ? (
              <>
                <Botao
                  variante="primario"
                  tamanho="sm"
                  onClick={salvar}
                  carregando={salvando}
                  aria-label={t("salvarLinha", { nome: equipamento.nome })}
                  title={t("salvarLinha", { nome: equipamento.nome })}
                  className="px-2.5"
                >
                  {!salvando && <Save aria-hidden className="h-4 w-4" />}
                </Botao>
                <Botao
                  variante="fantasma"
                  tamanho="sm"
                  onClick={() => {
                    setR(original);
                    setErro(null);
                  }}
                  disabled={salvando}
                  aria-label={t("desfazer", { nome: equipamento.nome })}
                  title={t("desfazer", { nome: equipamento.nome })}
                  className="px-2.5"
                >
                  <RotateCcw aria-hidden className="h-4 w-4" />
                </Botao>
              </>
            ) : (
              <Botao
                variante="fantasma"
                tamanho="sm"
                onClick={aoExcluir}
                aria-label={t("excluirItem", { nome: equipamento.nome })}
                title={t("excluirItem", { nome: equipamento.nome })}
                className="px-2.5 hover:bg-negativo/10 hover:text-negativo"
              >
                <Trash2 aria-hidden className="h-4 w-4" />
              </Botao>
            )}
          </div>
        </td>
      </tr>
      {erro && (
        <tr>
          <td colSpan={5} className="px-3 pb-2 text-[12.5px] font-bold text-negativo">
            {erro}
          </td>
        </tr>
      )}
    </>
  );
}
