import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Loader2, Upload, LogOut, X } from "lucide-react";
import { APP_TITLE, getLoginUrl } from "@/const";
import { trpc } from "@/lib/trpc";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { translateInsectName } from "@shared/insect-names";

export default function Home() {
  const { user, loading, isAuthenticated, logout } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const maskInputRef = useRef<HTMLInputElement>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [selectedMask, setSelectedMask] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [prediction, setPrediction] = useState<any>(null);

  const predictMutation = trpc.prediction.predict.useMutation();
  const historyQuery = trpc.prediction.history.useQuery(undefined, {
    enabled: isAuthenticated,
  });

  const handleImageSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Por favor, selecione uma imagem válida");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("A imagem deve ter menos de 5MB");
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      setSelectedImage(e.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleMaskSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Por favor, selecione uma máscara válida");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("A máscara deve ter menos de 5MB");
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      setSelectedMask(e.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handlePredict = async () => {
    if (!selectedImage) return;

    setIsProcessing(true);
    try {
      const base64 = selectedImage.split(",")[1];
      const fileName = fileInputRef.current?.files?.[0]?.name || "image.jpg";
      const maskBase64 = selectedMask ? selectedMask.split(",")[1] : undefined;

      const result = await predictMutation.mutateAsync({
        imageBase64: base64,
        maskBase64,
        fileName,
      });

      setPrediction(result);
      toast.success(`Inseto identificado: ${result.insectType}`);

      historyQuery.refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao processar imagem");
    } finally {
      setIsProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="animate-spin" size={40} />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
        <div className="text-center">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">{APP_TITLE}</h1>
          <p className="text-xl text-gray-600 mb-8">Identifique insetos a partir de fotos com IA</p>
          <Button
            size="lg"
            onClick={() => (window.location.href = getLoginUrl())}
            className="bg-indigo-600 hover:bg-indigo-700"
          >
            Fazer Login
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold text-gray-900">{APP_TITLE}</h1>
          <div className="flex items-center gap-4">
            <span className="text-gray-600">Olá, {user?.name}</span>
            <Button variant="outline" size="sm" onClick={logout}>
              <LogOut size={16} className="mr-2" />
              Sair
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            <Card className="p-8">
              <h2 className="text-2xl font-bold mb-6">Enviar Imagem</h2>

              <div
                className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center mb-6 cursor-pointer hover:border-indigo-500 transition"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={40} className="mx-auto mb-4 text-gray-400" />
                <p className="text-gray-600 mb-2">Clique para selecionar uma imagem</p>
                <p className="text-sm text-gray-500">ou arraste uma imagem aqui</p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageSelect}
                  className="hidden"
                />
              </div>

              {selectedImage && (
                <div className="mb-6">
                  <img
                    src={selectedImage}
                    alt="Selected"
                    className="max-w-full h-auto rounded-lg mb-4"
                  />

                  <div className="mb-4">
                    <h3 className="text-sm font-semibold text-gray-700 mb-2">Máscara (Opcional)</h3>
                    <div
                      className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:border-indigo-500 transition"
                      onClick={() => maskInputRef.current?.click()}
                    >
                      {selectedMask ? (
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-gray-600">Máscara selecionada</span>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedMask(null);
                            }}
                          >
                            <X size={16} />
                          </Button>
                        </div>
                      ) : (
                        <>
                          <Upload size={24} className="mx-auto mb-2 text-gray-400" />
                          <p className="text-sm text-gray-600">Clique para adicionar máscara</p>
                          <p className="text-xs text-gray-500">A máscara ajuda a melhorar a identificação</p>
                        </>
                      )}
                      <input
                        ref={maskInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleMaskSelect}
                        className="hidden"
                      />
                    </div>
                  </div>

                  <Button
                    onClick={handlePredict}
                    disabled={isProcessing}
                    className="w-full bg-indigo-600 hover:bg-indigo-700"
                  >
                    {isProcessing ? (
                      <>
                        <Loader2 size={16} className="mr-2 animate-spin" />
                        Processando...
                      </>
                    ) : (
                      "Identificar Inseto"
                    )}
                  </Button>
                </div>
              )}

              {prediction && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-6">
                  <h3 className="text-lg font-bold text-green-900 mb-4">Resultado da Predição</h3>
                  <div className="mb-4">
                    <p className="text-sm text-gray-600">Tipo de Inseto</p>
                    <p className="text-2xl font-bold text-green-700">{prediction.insectType || translateInsectName(prediction.insectTypeEn)}</p>
                  </div>
                  <div className="mb-4">
                    <p className="text-sm text-gray-600">Confiança</p>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-green-500 h-2 rounded-full"
                          style={{ width: `${prediction.confidence}%` }}
                        />
                      </div>
                      <span className="font-bold text-green-700">{prediction.confidence}%</span>
                    </div>
                  </div>
                </div>
              )}
            </Card>
          </div>

          <div>
            <Card className="p-6">
              <h2 className="text-xl font-bold mb-4">Histórico</h2>
              {historyQuery.isLoading ? (
                <div className="flex justify-center">
                  <Loader2 className="animate-spin" size={24} />
                </div>
              ) : historyQuery.data && historyQuery.data.length > 0 ? (
                <div className="space-y-3">
                  {historyQuery.data.slice(0, 5).map((pred) => (
                    <div key={pred.id} className="border rounded-lg p-3 text-sm">
                      <p className="font-bold text-indigo-600">{pred.insectType}</p>
                      <p className="text-gray-600">{pred.confidence}% confiança</p>
                      <p className="text-xs text-gray-500">
                        {new Date(pred.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-500 text-center py-8">Nenhuma predição ainda</p>
              )}
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
