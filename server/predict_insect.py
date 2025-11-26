#!/usr/bin/env python3
import sys
import json
import os
import numpy as np
from pathlib import Path

# Suppress TensorFlow warnings
os.environ['TF_CPP_MIN_LOG_LEVEL'] = '3'

try:
    import tensorflow as tf
    from tensorflow import keras
    from tensorflow.keras.preprocessing import image
    from tensorflow.keras.applications.efficientnet import preprocess_input as effnet_preprocess
    from PIL import Image
except ImportError as e:
    print(json.dumps({"error": f"Failed to import required libraries: {str(e)}"}))
    sys.exit(1)

# Class names mapping (English)
CLASS_NAMES_EN = [
    "ants", "bees", "beetle", "catterpillar", "earthworms", "earwig",
    "grasshopper", "moth", "slug", "snail", "wasp", "weevil"
]

# Portuguese translations
CLASS_NAMES_PT = [
    "Formigas", "Abelhas", "Besouro", "Lagarta", "Minhocas", "Tesourinha",
    "Gafanhoto", "Mariposa", "Lesma", "Caracol", "Vespa", "Gorgulho"
]

# Create mapping
INSECT_NAME_MAP = dict(zip(CLASS_NAMES_EN, CLASS_NAMES_PT))

IMG_SIZE = 224
MODEL_PATH = Path(__file__).parent / "models" / "pests_effnetb0.h5"

def load_model():
    """Load the Keras model"""
    try:
        if not MODEL_PATH.exists():
            raise FileNotFoundError(f"Model file not found at {MODEL_PATH}")
        
        # Load with custom objects for EfficientNet
        custom_objects = {
            "swish": keras.activations.swish,
            "relu6": keras.activations.relu,
        }
        
        model = keras.models.load_model(str(MODEL_PATH), custom_objects=custom_objects, compile=False)
        return model
    except Exception as e:
        raise RuntimeError(f"Failed to load model: {str(e)}")

def preprocess_image(image_path, mask_path=None):
    """Preprocess image for EfficientNet with optional mask"""
    try:
        # Load image
        img = image.load_img(image_path, target_size=(IMG_SIZE, IMG_SIZE))
        x = image.img_to_array(img)
        
        # Apply mask if provided
        if mask_path and Path(mask_path).exists():
            try:
                # Load mask
                mask = image.load_img(mask_path, color_mode="grayscale", target_size=(IMG_SIZE, IMG_SIZE))
                m = image.img_to_array(mask).astype("float32") / 255.0
                m = (m > 0.5).astype("float32")
                
                # Apply mask to image (repeat for 3 channels)
                m3 = np.repeat(m, 3, axis=-1)
                x = x * m3 + x * (1.0 - m3) * 0.35
            except Exception as mask_error:
                # If mask fails, continue without it
                pass
        
        # Use EfficientNet preprocessing
        x = effnet_preprocess(x.astype("float32"))
        
        # Add batch dimension
        x = np.expand_dims(x, axis=0)
        
        return x
    except Exception as e:
        raise RuntimeError(f"Failed to preprocess image: {str(e)}")

def predict_insect(image_path, mask_path=None):
    """Predict insect type from image with optional mask"""
    try:
        # Load model
        model = load_model()
        
        # Preprocess image
        x = preprocess_image(image_path, mask_path)
        
        # Make prediction
        predictions = model.predict(x, verbose=0)[0]
        
        # Get the index of the highest probability
        max_index = int(np.argmax(predictions))
        max_prob = float(predictions[max_index])
        
        # Convert to percentage
        confidence = round(max_prob * 10000) / 100
        
        # Get all predictions sorted by confidence (with Portuguese names)
        all_predictions = [
            {
                "name": INSECT_NAME_MAP[CLASS_NAMES_EN[i]],
                "nameEn": CLASS_NAMES_EN[i],
                "confidence": round(float(predictions[i]) * 10000) / 100
            }
            for i in range(len(CLASS_NAMES_EN))
        ]
        all_predictions.sort(key=lambda x: x["confidence"], reverse=True)
        
        return {
            "insectType": INSECT_NAME_MAP[CLASS_NAMES_EN[max_index]],
            "insectTypeEn": CLASS_NAMES_EN[max_index],
            "confidence": confidence,
            "allPredictions": all_predictions
        }
    except Exception as e:
        raise RuntimeError(f"Failed to predict insect: {str(e)}")

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(json.dumps({"error": "Usage: python predict_insect.py <image_path> [mask_path]"}))
        sys.exit(1)
    
    image_path = sys.argv[1]
    mask_path = sys.argv[2] if len(sys.argv) > 2 else None
    
    try:
        result = predict_insect(image_path, mask_path)
        print(json.dumps(result))
    except Exception as e:
        print(json.dumps({"error": str(e)}))
        sys.exit(1)
