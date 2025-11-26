import { spawn } from "child_process";
import * as path from "path";
import * as fs from "fs";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface PredictionResult {
  insectType: string;
  confidence: number;
  allPredictions: Array<{ name: string; confidence: number }>;
}

export interface PredictionInput {
  imageBase64: string;
  maskBase64?: string;
  fileName: string;
}

/**
 * Predict insect type from image using Python script with optional mask
 */
export function predictInsect(imagePath: string, maskPath?: string): Promise<PredictionResult> {
  return new Promise((resolve, reject) => {
    const pythonScript = path.join(__dirname, "predict_insect.py");

    // Verify image exists
    if (!fs.existsSync(imagePath)) {
      reject(new Error(`Image file not found: ${imagePath}`));
      return;
    }

    // Verify Python script exists
    if (!fs.existsSync(pythonScript)) {
      reject(new Error(`Python script not found: ${pythonScript}`));
      return;
    }

    const env = { ...process.env };
    // Remove problematic Python environment variables
    delete env.PYTHONHOME;
    delete env.PYTHONPATH;
    delete env.NUITKA_PYTHONPATH;
    delete env.OTEL_PYTHON_LOG_CORRELATION;

    const args = [pythonScript, imagePath];
    if (maskPath && fs.existsSync(maskPath)) {
      args.push(maskPath);
    }

    const python = spawn("/usr/bin/python3.11", args, {
      timeout: 60000,
      env,
    });

    let stdout = "";
    let stderr = "";

    python.stdout.on("data", (data) => {
      stdout += data.toString();
    });

    python.stderr.on("data", (data) => {
      stderr += data.toString();
    });

    python.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(`Python script failed with code ${code}: ${stderr}`));
        return;
      }

      try {
        const result = JSON.parse(stdout);

        if (result.error) {
          reject(new Error(result.error));
          return;
        }

        resolve(result as PredictionResult);
      } catch (error) {
        reject(
          new Error(
            `Failed to parse prediction result: ${error instanceof Error ? error.message : "Unknown error"}`
          )
        );
      }
    });

    python.on("error", (error) => {
      reject(new Error(`Failed to spawn Python process: ${error.message}`));
    });
  });
}
