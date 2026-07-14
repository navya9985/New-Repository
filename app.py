from flask import Flask, request, jsonify
import pandas as pd

app = Flask(__name__)

@app.route("/process-attendance", methods=["POST"])
def process_attendance():
    file = request.files["file"]

    # ✅ READ EXCEL CORRECTLY
    df = pd.read_excel(file, engine="openpyxl")

    # ✅ REMOVE EMPTY ROWS
    df = df.dropna(how="all")

    # ✅ FIX COLUMN NAMES
    df.columns = [str(c).strip() for c in df.columns]

    fixed_cols = ["studentId", "name", "email"]
    date_cols = [c for c in df.columns if c not in fixed_cols]

    result = []

    for _, row in df.iterrows():
        if pd.isna(row["email"]):
            continue

        days = {}
        attended = 0

        for d in date_cols:
            val = str(row[d]).strip().lower()
            if val == "nan":
                val = "no"

            days[str(d)] = val
            if val == "yes":
                attended += 1

        total = len(date_cols)
        percent = (attended / total) * 100 if total else 0

        risk = (
            "Low" if percent >= 75
            else "Medium" if percent >= 60
            else "High"
        )

        result.append({
            "studentId": int(row["studentId"]),
            "name": str(row["name"]).strip(),
            "email": str(row["email"]).strip().lower(),
            "attendanceDays": days,
            "totalClasses": total,
            "attended": attended,
            "attendancePercentage": percent,
            "riskLevel": risk
        })

    print("TOTAL ROWS SENT:", len(result))  # 🔍 DEBUG
    return jsonify(result)

if __name__ == "__main__":
    app.run(port=5000, debug=True)