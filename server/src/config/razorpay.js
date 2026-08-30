import Razorpay from "razorpay";

function requireEnvironmentVariable(
  name
) {
  const value =
    process.env[name];

  if (!value) {
    throw new Error(
      `${name} is missing from the server environment.`
    );
  }

  return value;
}

const razorpay =
  new Razorpay({
    key_id:
      requireEnvironmentVariable(
        "RAZORPAY_KEY_ID"
      ),

    key_secret:
      requireEnvironmentVariable(
        "RAZORPAY_KEY_SECRET"
      ),
  });

export default razorpay;