package com.themistra.payment.hold;

/** The action does not apply to this kind of hold - re-screening a reorg hold, re-verifying a screening hold (409). */
public class WrongHoldActionException extends RuntimeException {
    public WrongHoldActionException(String message) {
        super(message);
    }
}
